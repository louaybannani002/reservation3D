# Parametric restaurant components

Run `npm run dev` and open `/dev/gallery` to inspect Chair, DiningTable, Banquette, DividerScreen, FlutedColumn, Bar and Entrance separately. Orbit with a drag and zoom with the wheel. Select 2, 4 or 6 table places; toggle the mobile divider; open and close the entrance doors. The diagnostics report rendered FPS, draw calls, triangles and DPR. An idle demand-rendered view correctly reports zero FPS.

The `/walkthrough` preview now contains chairs, table settings, banquettes, the divider and curved counter at the canonical coordinates. It uses the reusable column and double-door components. The existing lighting owns the walkthrough pendants, avoiding duplicate globes. The complete bar rear assembly and exterior are available in the gallery; their relationship to the room is still unmeasured.

## Source and component contract

All physical dimensions, appearance defaults, detail counts, prototype variants and gallery framing settings come from `packages/layout/restaurant-layout.json`. Its `components` section adds the reusable profiles; existing table/seat IDs, coordinates and database seed remain unchanged. All dimensions remain **ESTIMATED**. Rendering variants do not create reservable seats.

Import components from `apps/web/src/3d/index.ts` and mount them beneath `ModelResources` within an existing canvas. Components use local coordinates: Y up, ground at Y=0. Place an assembly in a group using its inventory entry's X/Z and Y rotation. Chairs and benches face local +Z; table width follows X; the bar follows Z with its customer face toward -X. Entrance origin is the center of the door threshold, with the street toward +Z and steps below Y=0.

| Component | Props from the layout | Construction |
| --- | --- | --- |
| Chair | `spec = components.chair` | Curved upholstered back, inner buttons, padded seat, exposed supports and splayed dark legs. The back uses the canonical upholstery thickness ratios. |
| DiningTable | `spec` containing width/depth/height/capacity | Shared rounded top, pedestal, 2/4/6 mats and hollow tumblers, central black holder. Unsupported capacities fail explicitly. |
| FurnitureInstances | `chairs` placements and `tables` specs | Batches the entire restaurant furniture inventory by geometry/material, rather than creating a mesh tree for each chair. |
| Banquette | `spec` width/depth/height | Upholstered seat/back sections with visible seams and recessed dark base. |
| DividerScreen | `spec = divider`, `mobile` | Three arched inserts, rectangular frame and two outer rings matching the photographic brief. Desktop uses frosted translucent panels and geometric ribs; mobile uses opaque frosted panels and one quarter of the ribs. |
| FlutedColumn | `spec` width/depth/height; optional `top` | Capsule-like fluted extrusion and shared copper bands. `top` aligns the upper band with a suspended ceiling. |
| Bar | `spec = bar`, optional `rear` and `pendants` | Bowed counter with rounded returns, instanced ribs, teal shelves, hanging globes and an arched oven opening. The gallery rear assembly reserves a provisional alcove behind the shelves; shelves do not cross the oven. |
| Entrance | `spec = door`, `open`, optional `facade` | Animated paired hinged leaves, procedural stone facade, three illuminated risers, canopy, alpha-mapped emissive leaf surround and gold sign mask. `facade=false` renders only the doors. |

The double doors and three risers are requested prototypes, overriding the earlier photographic uncertainty without claiming measurements. Divider rings retain the two outer circles established by the photos. The oven identity, alcove, exact furniture dimensions, facade orientation and door swing still need site confirmation.

## Rendering and budget

`ModelResources` owns shared materials and primitive geometry and disposes them on unmount. `Batch` writes instance matrices only when inputs change, then computes bounds for culling. Repeated chairs, table parts, mats, glasses, flutes, globes and frame bars use instanced draws. Custom arch/column/counter geometry is memoized and disposed independently. Transparent glass is deliberately approximate: no refractive render targets or per-object reflection passes.

The only custom animation loop updates the two door group rotations with scalar arithmetic, allocating no objects per frame. It requests frames only while moving and stops at the target. The gallery does not use cached shadows; if an interactive entrance is added to the walkthrough later, invalidate its cached directional shadow as well as the canvas when a leaf moves.

Stone uses the existing small procedural travertine texture. Leaf and text masks are generated locally from canvas, without external image or font requests. Sign lettering is a gold alpha-tested plane, not an extruded font asset. The leaf surround is an alpha-tested emissive plane over a dark backing. No GLB, remote font, photo texture or paid service is used. Narrow/coarse-pointer walkthrough devices start in low-power mode; the gallery exposes the divider tradeoff explicitly.

`npm run build` checks the gzip sum of **all** output, including the lazy gallery, against 3 MB and checks individual downloaded texture sizes against 150 KB. Unit tests cover valid geometry, transformed placements, batch reuse and place-setting counts/bounds. The browser gallery test renders every model, table variant, mobile divider and door animation and saves ignored screenshots. Existing walkthrough tests continue to cover rendering modes and context fallback.

Commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. No database migrations or credentials are required for this task. Next, review the estimated models and measured placement before connecting visual seat selection; wait for authorization before starting that work.
