# L'Aromate Reservations

## Scope and ownership

- Build a 3D walkthrough of L'Aromate in Sousse, Tunisia, with seat selection for a date/time interval, live occupancy, and database-enforced prevention of double booking.
- Work on `main` in https://github.com/louaybannani002/reservation3D. Never initialize a replacement repository.
- The only author and committer is `louaybannani002`. Set repository-local `user.name` accordingly and use the globally configured email; if missing, ask for an email. Do not change global Git configuration.
- Never add co-author trailers, generated-content attributions, tool/model attributions, or other contributor names in commits or repository content.

## Stack and data

- Vite, React, TypeScript with strict mode, React Three Fiber/drei, and Tailwind.
- Supabase: Postgres 15+, Auth, RLS, RPC functions, and Realtime.
- Vitest and Playwright; Supabase CLI for versioned migrations; pgTAP or SQL tests for database logic.
- `packages/layout/restaurant-layout.json` is the single source of truth for geometry and stable seat identifiers. Derive render data and database seat seeds from it; do not maintain duplicate geometry.
- All business rules must be enforced in Postgres functions and constraints, never only in the client. Realtime and displayed availability are advisory; transactional database decisions are authoritative.

## Security and secrets

- Enable RLS on every application table, including tables used by Realtime. Deny access unless a policy explicitly permits it. Enforce booking mutations through authorized RPC functions.
- Never ask for secrets in chat. Read secrets only from gitignored `.env` files; maintain `.env.example` with placeholders and explain which values the user must fill in.
- Before any task requiring credentials, list exactly what is needed, where to obtain it, and which ignored file should contain it, then wait for confirmation. For Git push authentication, direct the user to local sign-in; never request a token in chat.
- Never commit `.env` files, keys, tokens, or database passwords. Keep ignore rules and the gitleaks pre-commit scan enabled. Add a CI secret check in the later CI task. Never bypass a failed scan.
- The `service_role` key and database password must never appear in `apps/web`, browser bundles, or any `VITE_*` variable. Only anon/publishable keys and public site keys may be exposed as keys there.
- Privileged database functions must validate identity and permissions, use a fixed safe search path, qualify objects, and restrict execution grants. Clients cannot choose an owner identity or write occupancy directly.

## Free-tier budget

- Use only Netlify static hosting, Supabase Free, and GitHub Actions within free allowances, with no credit card required. No paid services, always-on application servers, Redis, paid add-ons, or automatic paid top-ups.
- Keep the initial compressed web download strictly below 3 MB, including scripts, CSS, fonts, geometry, and textures needed for the first usable screen.
- Minimize Netlify builds/deploys and Supabase egress: small assets, narrow Realtime subscriptions, bounded queries, short artifact retention, and no frequent polling or artificial keep-alive traffic.
- If a free limit is reached, accept reduced availability or pause service instead of spending money. Recheck provider limits before deployment.

## Task workflow

1. Ask if requirements are unclear. Stay within the current task; do not start the next task automatically.
2. Make changes and update relevant documentation and `.env.example`.
3. Run lint and tests after every task, plus appropriate database/concurrency tests for database changes. If tooling does not yet exist in a documentation-only task, explicitly report lint/tests as unavailable; do not claim they passed.
4. Review staged changes for secrets and unintended content. Commit with a conventional message, as `louaybannani002` only, with the gitleaks hook enabled.
5. Push to `origin/main`. If authentication is missing, explain how to sign in locally and wait; never ask for tokens in chat.
6. Print a summary of changes, validation, how to run, and the next step, then STOP. Wait for explicit authorization before the next task.
