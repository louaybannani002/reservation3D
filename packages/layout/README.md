# Restaurant layout

`restaurant-layout.json` is the sole source of geometry and stable seat identifiers. It implements an **ESTIMATED local development fixture** from [the design specification](../../docs/design-spec.md): five tables, twenty selectable seats, and architectural components. It is explicitly not approved production inventory.

Coordinates are world-space meters, with X pointing right and negative Z toward the rear. Rotations are radians about Y. Table width follows local X and depth local Z; bar length follows local Z. Seat IDs remain stable across coordinate corrections. Banquette modules are visual; only explicit seat records represent selectable places.

Run `npm run layout:seed` after changes, then `npm run layout:check`. The resulting `supabase/seed.sql` is derived output, not a second geometry source. Run `npm run db:reset` to apply the fixture to the local database. Confirm measurements and inventory before enabling production booking.
