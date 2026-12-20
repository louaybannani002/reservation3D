# L'Aromate Reservations

A planned 3D seat reservation experience for L'Aromate in Sousse, Tunisia, with live occupancy and database-enforced prevention of double booking.

This repository currently contains documentation and repository safeguards only. There is no application to run, no database migration, and no lint or test runner yet.

- [Project rules](AGENTS.md)
- [Architecture](docs/architecture.md)
- [Photographic design specification](docs/design-spec.md) and [reference photos](reference/)

The planned stack is Vite, React, strict TypeScript, React Three Fiber/drei, Tailwind, and Supabase. Hosting uses only Netlify Free, Supabase Free, and GitHub Actions within free allowances, without a credit card.

## Local setup

Install Git and [gitleaks](https://github.com/gitleaks/gitleaks#installing) version 8.30.1 or a compatible newer version on your PATH. Then run:

```sh
git config --local user.name louaybannani002
git config --local user.email "YOUR_GIT_EMAIL"
git config --local core.hooksPath .githooks
gitleaks version
```

Use your globally configured Git email if present; otherwise choose your own email. The pre-commit hook scans staged changes, redacts findings, and blocks commits when gitleaks is missing or reports an error. Do not bypass it. Re-enable the hook on every fresh clone. A CI secret scan will be added in the CI task.

On Windows, the hook also accepts a repository-local installation at `.tools/gitleaks/gitleaks.exe` (ignored by Git). Verify release downloads against the official checksum file before using them.

No credentials are required now. `.env.example` lists future public browser configuration with placeholders; do not fill it with actual credentials. Before connecting services, wait for instructions listing exactly which values to obtain and where to put them. Never paste secrets into chat. Never put a privileged key or database password in `apps/web` or any `VITE_*` variable.

The next task, only after explicit authorization, is to scaffold the agreed stack and lint/test tooling. Geometry and booking-policy details must be agreed before implementing them.
