# L'Aromate Reservations

A planned 3D seat reservation experience for L'Aromate in Sousse, Tunisia, with live occupancy and database-enforced prevention of double booking.

The repository contains a procedural furnished 3D preview, email sign-in, session-protected seat availability, a typed Supabase API layer, Realtime synchronization, database constraints and RLS, booking RPCs, an estimated layout seed, tests, and CI. Reusable furniture and an isolated component gallery are available; seat picking and booking controls are not implemented yet.

- [Project rules](AGENTS.md)
- [Architecture](docs/architecture.md)
- [Booking RPC contract](docs/rpc-api.md)
- [Auth, Realtime, and cloud migration setup](docs/cloud-setup.md)
- [3D foundation and performance controls](docs/3d-foundation.md)
- [Parametric components and gallery](docs/3d-components.md)
- [Photographic design specification](docs/design-spec.md) and [reference photos](reference/)

The stack is Vite, React, strict TypeScript, React Three Fiber/drei, Tailwind, and Supabase. The 3D preview is lazy-loaded at `/walkthrough`; it uses the canonical layout and procedural materials without downloaded assets. Hosting uses only Netlify Free, Supabase Free, and GitHub Actions within free allowances, without a credit card.

## Local setup

Install Node 22.13+ within the Node 22 release line, npm 11.21.3, Git, Docker Desktop with Linux containers, and [gitleaks](https://github.com/gitleaks/gitleaks#installing) version 8.30.1 or a compatible newer version on your PATH. After selecting the Node version, use `npm install --global npm@11.21.3` if needed. Then run from the repository root:

```sh
git config --local user.name louaybannani002
git config --local user.email "YOUR_GIT_EMAIL"
npm ci
npm run hooks:install
gitleaks version
npm run dev
```

Use your globally configured Git email if present; otherwise choose your own email. The pre-commit hook scans staged changes, redacts findings, and blocks commits when gitleaks is missing or reports an error. Do not bypass it. Re-enable the hook on every fresh clone. CI also scans repository history with gitleaks on every PR and push.

On Windows, the hook also accepts a repository-local installation at `.tools/gitleaks/gitleaks.exe` (ignored by Git). Verify release downloads against the official checksum file before using them.

Open http://127.0.0.1:5173 or http://127.0.0.1:5173/walkthrough for the 3D preview, or http://127.0.0.1:5173/dev/gallery for isolated components. Stop the web server with Ctrl+C. No credentials or `.env` file are required for the landing page or architectural preview. The preview offers daylight/evening, low-power mode, and an FPS/draw-call debug overlay.

## Local database

The Supabase CLI initialized `supabase/config.toml`; npm pins the CLI for reproducibility. Its current installer does not require the older archive dependency. The reviewed esbuild install script is explicitly approved in `package.json`; other install scripts are not broadly allowed. npm 11 avoids a workspace peer-resolution failure encountered with npm 10. Run these from the repository root with Docker Desktop running:

```sh
npm run db:start
npm run db:reset
npm run db:test
npm run db:stop
```

`db:start` is `supabase start` through the local CLI. The first start downloads Docker images and can take several minutes. Studio is available at http://127.0.0.1:54323. `db:reset` recreates only this project's local database and applies migrations and `seed.sql`; it deletes local data. Do not use it against valuable development data. `db:stop` preserves local data. No remote project login is needed. Do not expose the development stack to the public internet.

Reset installs profiles, inventory, settings, reservations, holds, public occupancy, the private exclusion bridge, group retry records, rate counters, and five booking RPCs. It seeds five estimated tables and twenty seats from `packages/layout/restaurant-layout.json`. This is a local fixture, not approved production inventory; opening hours are empty and booking is disabled. A reservation row claims one seat; group confirmation creates all requested seat rows atomically. API clients can write only through authenticated RPCs.

`npm run layout:seed` regenerates the SQL seed; `npm run layout:check` detects drift. Database tests include SQL constraints/RLS/expiry/RPC checks, two-session source races, and twenty-session RPC races through local Docker/psql. These use temporary test users and clean their records up. The cron job removes expired holds every minute, with trigger-based status updates and lazy cleanup during writes. Keep Docker services stopped when not developing.

## Configuration and checks

Copy the root `.env.example` to `apps/web/.env.local` without overwriting existing credentials. Vite reads environment files from `apps/web`. Set the public Supabase URL and anon/publishable key there. Turnstile is optional behind `VITE_TURNSTILE_ENABLED`; enabling it also requires the public site key and Supabase's server-side CAPTCHA configuration. Never paste credentials into chat or put privileged keys or database passwords in `apps/web` or `VITE_*` variables. See [cloud setup](docs/cloud-setup.md) for exact migrations, credential locations, redirect URLs and the built-in hosted email sender's team-only limits. No hosted migration has been applied by this task.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run db:types
npm run test:integration
```

Playwright starts the Vite server automatically unless it is already running. Its smoke test checks a direct SPA URL and Tailwind styling. Type generation and integration tests require the running, migrated local Docker database; the two-client test verifies hold propagation within two seconds without using cloud credentials. The build checks that the entire compressed output stays below 3 MB, a conservative bound on the initial download. Reference photos are not bundled.

GitHub Actions runs lint, typecheck, unit tests, a production build/budget check, and a secret scan on every PR and push. It uses standard Linux runners, cancels superseded runs, and does not deploy or require hosted credentials. Browser and database tests are local commands for this scaffold.

## Static hosting and next step

`netlify.toml` builds from the repository root with `npm run build` and publishes `apps/web/dist`, with an SPA fallback and security headers. Connect the repository to Netlify Free only in an authorized deployment task. The CSP allows the planned Supabase/Turnstile origins; narrow the Supabase wildcard to the selected project at integration time. No deployment is performed by this scaffold.

Next, only after authorization: review the estimated components and add interactive seat selection. The reviewed cloud migrations and Auth redirects/templates still await confirmation. Confirm opening hours, slot/cancellation policies and actual inventory before enabling production bookings. The current JSON and seed remain explicitly estimated development fixtures.
