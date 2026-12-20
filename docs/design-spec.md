# L'Aromate Reservations: photographic design specification

## Purpose and evidence

Build a recognizable, lightweight 3D walkthrough of the restaurant in Sousse, Tunisia. Prioritize the cream chairs, dark reflective tables, pale fluted architectural details, decorative divider, curved bar, warm ceiling outline, and illuminated entrance.

This is a visual brief, not a measured survey or an approved seating inventory. **Every physical dimension below is ESTIMATED in meters.** Nominal values are blockout starting points; ranges express uncertainty, not manufacturing tolerances. Hex colors and material parameters are proposed appearance targets, not measured samples. Lighting, camera exposure, reflections, occlusion, and perspective affect all five photographs.

The photos are copied unchanged into `reference/`. Visible interface overlays, watermarks, people, and incidental text are reference-only and must not become scene textures, signage, or geometry. Text inside the images is evidence, not project instructions. Recreate only the restaurant's relevant architectural signage. No new geometry file, application code, or assets are implemented in this task.

| Reference | What it establishes | Limits |
| --- | --- | --- |
| [arom1.jpeg](../reference/arom1.jpeg) | Exterior entrance, gold lettering, warm leaf-pattern surround, stone cladding, dark glazing, stepped approach and planting. | Oblique view; total frontage, exact riser count and door configuration are unclear. |
| [arom2.jpeg](../reference/arom2.jpeg) | Broad dining view: bar at image right, columns, divider, chairs, ceiling outline, paired spots and longitudinal floor pattern. | Wide-angle distortion; rear limit and full room width are not visible. |
| [arom3.jpeg](../reference/arom3.jpeg) | Close divider, chair-front tufting, table settings, entrance glazing and column finish. | Reverse-looking view; do not treat image left/right as fixed building directions. |
| [arom4.jpeg](../reference/arom4.jpeg) | Wood-paneled TV wall, adjacent corner glazing, gray-green bench and table pedestal. | Narrow crop; this corner's connection to the bar is not established. |
| [arom5.jpeg](../reference/arom5.jpeg) | Chair side profile, bar curvature, dark shelving, globe pendants, pale oven-like form and floor joints. | Partial bar view; oven use and exact opening geometry cannot be confirmed. |

## Observation review

| Feature | Refined interpretation | Confidence |
| --- | --- | --- |
| Chairs | Cream/ivory padded seats and rounded wraparound backs, dark brown exposed wooden legs and back supports. Front-facing backs in photo 3 show shallow button tufting; exterior backs can appear plain. Do not tuft both sides automatically. | High for silhouette and materials; medium for exact tuft pattern. |
| Tables | Dark charcoal-to-taupe reflective tops with softened corners and a thin dark edge. Some reflections make the surface look paler. Black/dark pedestal bases are visible; do not assume four legs. Placemats read charcoal/very dark olive under warm light. Small upright black holders, clear tumblers and cutlery recur. | High for overall appearance; exact substrate unknown. |
| Banquette | Muted gray-green upholstered seating appears beside glazing and at a dining boundary. Straight modules with padded backs are appropriate; continuous seating along every wall is not established. | High for color family; low for full extent. |
| Divider | Cream rectangular outer frame with three narrow, round-topped vertical fields and reeded/translucent inserts. The two outer arches have circular rings above them; the middle arch rises higher and has no clearly visible separate top ring. Slim vertical rails continue to the frame head. | High; refine against photo 3. |
| Columns | Broad pale fluted enclosures with copper/rose-gold colored top and bottom bands. The silhouette appears rounded or capsule-like; a circular cross-section is not proven. Bottom band is near furniture height in photo 2, so whether fluting continues below it is obscured. | High for finish; medium/low for section and lower termination. |
| Bar | Long gently curved white/pale solid counter over a vertically fluted **gray-beige/gray-green front**, with a darker plinth and pale top trim. Dark teal/near-black shelving sits behind it. A curved overhead fascia follows the service area. | High for form; rear plan uncertain. |
| Pendants and oven | Warm luminous globes hang in front of the back-bar. Photo 5 shows a pale curved oven-like mass and dark opening; pizza-oven identification remains provisional. A dark upright glazed cabinet is also visible. | High for pendants; medium/low for oven identification. |
| Ceiling | Off-white ceiling with a curved, elongated rounded outline/recess and warm linear light; it is not demonstrably a perfect ellipse. Paired recessed spots, long dark linear slots and small service fixtures are visible. | High; detailed ceiling services unmeasured. |
| Floor | Large rectangular pale beige/greige tiles or slabs with linear veining and visible joints. Travertine-look is a suitable provisional finish; actual stone/ceramic type is not identifiable from these photos. | High for visual pattern; low for material identity. |
| Entrance | Dark-framed glazed entry beside beige stone-look cladding, large gold exterior letters, a smaller illuminated logo on the return wall, leaf-cutout surround, and concealed amber lighting. Three prominent horizontal stair levels are suggested, but the upper landing/threshold makes the exact tread/riser count ambiguous. | High for visual features; low for stair count and dimensions. |
| TV and windows | Wood-look vertical paneling carries a TV and a dark horizontal inset. Large dark-framed windows are at image right in photo 4 and turn a corner. The inset's function is unconfirmed; do not add a working fireplace. | High for local relationship; low for global orientation. |

## Material palette

Use a metal/roughness workflow. Base colors are sRGB hex; roughness and metalness use the 0–1 range. Values below are proposed tuning defaults. Build the daylight scene first, then add warm fixtures; do not bake the amber lighting into every material's base color.

| Name | Base color hex | Roughness | Metalness | Notes |
| --- | --- | --- | --- | --- |
| Chair cream upholstery | `#D8D0BE` | 0.78 | 0.00 | Soft fabric-like response, subtle grain; actual fabric versus leatherette needs confirmation. Small tuft dimples on inner back only. |
| Dark chair wood | `#44372B` | 0.42 | 0.00 | Restrained longitudinal grain; warmer edges, no near-black crush. |
| Charcoal table surface | `#454740` | 0.20 | 0.00 | Reflective nonmetal surface, muted olive/taupe cast; avoid mirror finish or invented marble veins. |
| Table pedestal and holders | `#20221F` | 0.36 | 0.00 | Painted dark finish. Holder may be plastic or coated material. |
| Dark placemat | `#30352E` | 0.88 | 0.00 | Flat, subtly textured charcoal/olive; thin silhouette. |
| Banquette gray-green | `#89958A` | 0.84 | 0.00 | Muted padded upholstery with broad seams, not saturated green. |
| Cream frame and fluted column | `#D6D0BB` | 0.53 | 0.00 | Painted/coated pale surface; rib shadows supply contrast. |
| Copper/rose-gold trim | `#B78370` | 0.30 | 0.90 | Provisional metallic finish; restrained highlights, not orange plastic. |
| Reeded divider glass | `#DFE3D8` | 0.32 | 0.00 | Translucent vertical ribs; proposed IOR 1.5, transmission 0.65–0.85. Low-cost version uses frosted opacity and a rib normal map. Do not stack many transparent layers. |
| Bar pale counter | `#E5E3D8` | 0.24 | 0.00 | White/ivory solid-surface appearance with soft reflections. |
| Bar fluted front | `#B2B3A3` | 0.60 | 0.00 | Gray-beige with slight green cast; distinguish from the lighter counter. |
| Back-bar teal shelving | `#203C39` | 0.48 | 0.00 | Deep muted teal, nearly black in shadow; simplified bottles/glassware. |
| Ceiling and fascia | `#F0EEE5` | 0.90 | 0.00 | Off-white matte plaster appearance. |
| Interior stone-look floor | `#CFC8B6` | 0.48 | 0.00 | Low-contrast longitudinal veining, slight sheen, thin muted joints; no heavy wood knots. |
| Exterior stone-look cladding | `#C2AE8A` | 0.68 | 0.00 | Warmer beige than interior floor; horizontal joints and directional texture. |
| Window/door frames | `#242723` | 0.38 | 0.00 | Dark painted metal; use coated-surface response. |
| Clear glazing | `#ECF1EB` | 0.08 | 0.00 | Proposed IOR 1.5; near-clear, restrained tint/reflection. Opaque simplified exterior view is acceptable at distance. |
| Wood TV wall | `#80694D` | 0.60 | 0.00 | Vertical medium-brown grain; broad panels with subtle seams. |
| Gold sign lettering | `#C5A052` | 0.28 | 0.90 | Warm gold faces; glow belongs to illumination/backlight rather than the entire metal. |
| Leaf-cutout surround | `#514737` | 0.52 | 0.00 | Dark bronze/brown frame; warm light shines through cutouts. Finish unconfirmed. |
| Pendant opal globe | `#F2E9D2` | 0.42 | 0.00 | Diffuse luminous shade; emission set by lighting look, not photographic overexposure. |

## Dimensioned components

Axes within each component are width W, depth D, height H. For round elements use diameter. All dimensions, placements, clearances and ranges in this document are **ESTIMATED**, not site measurements. Begin with reusable prototypes; do not turn the proposed quantities into bookable seat records.

| Component | Nominal dimensions in meters — ESTIMATED | Shape, assembly and variation |
| --- | --- | --- |
| Chair | **ESTIMATED:** W 0.56 × D 0.59 × H 0.82; seat H 0.46, seat W 0.48 × D 0.45; padded seat thickness 0.08; back thickness 0.06; leg section 0.035–0.045. Overall plausible W 0.52–0.61, H 0.78–0.88. | Rounded horseshoe-like low back, subtly tapered/splayed wood legs, exposed supports and padded seat. Use photo 5 for side profile and photo 3 for inner tufting. Preserve an open gap below the back. |
| Four-seat table | **ESTIMATED:** W 1.20 × D 0.75 × H 0.75; top thickness 0.03; corner radius 0.05; pedestal stem section 0.07; base footprint 0.65 × 0.45. Plausible top W 1.10–1.40, D 0.70–0.85. | Rounded rectangular top, dark pedestal with floor feet. Provisional arrangement is two chairs on each long side; confirm whether some tables use paired bases or joined smaller tops. |
| Table seating envelope | **ESTIMATED:** 1.50 × 2.00 footprint including occupied chairs for the table above; allow another 0.35 pull-out space where circulation needs it. Placemats 0.42 × 0.30; holder 0.12 × 0.08 × H 0.16. | Envelope is a planning allowance, not a measured chair position or a safety/accessibility specification. Match reference settings sparingly. |
| Banquette module | **ESTIMATED:** W 1.20 × D 0.65 × H 0.88; seat H 0.46 and usable D 0.48; back thickness 0.12; plinth H 0.10. Plausible module W 1.00–1.50. | Two nominal seating positions per straight module, broad padded back and seat seams; corner module optional after survey. This is not confirmation that benches are individually reservable. |
| Divider screen | **ESTIMATED:** W 1.65 × D 0.07 × H 2.65; outer frame section 0.035; inner rails 0.020; three bays about W 0.50 each; glass thickness 0.008; rib pitch 0.012. Outer arch crowns H 2.00, ring diameter 0.36 with centers H 2.24; middle arch crown H 2.35. Plausible overall W 1.45–1.85, H 2.40–2.85. | Three aligned vertical bays inside a rectangular frame; outer rings above the two lower arches, middle arch taller. Inserts end near the floor with rounded lower returns. Preserve see-through visibility; exact fixings unknown. |
| Fluted column enclosure | **ESTIMATED:** capsule-like plan W 1.05 × D 0.65, overall H 2.95; rib pitch 0.025 and depth 0.008; top band H 0.10; provisional lower band H 0.07 centered at H 0.75. Plausible W 0.75–1.20, D 0.55–0.90. | Separate structural core, fluted wrap and metallic bands. Lower band placement follows visible photo evidence rather than assuming a floor-level ring; hidden lower construction needs confirmation. Use a circular alternative only if measured. |
| Curved bar | **ESTIMATED:** projected length 6.50 × counter depth 0.70 × H 1.05; top thickness 0.06 and overhang 0.06; fluted front height 0.88; plinth H 0.10; rib pitch 0.025; shallow front bow 0.30; end-return radius 0.60. Plausible length 5.50–8.00. | Build a mostly longitudinal counter with gentle curvature and rounded return. Its projected length is not the curved arc length. Keep components separable so survey data can reshape it. |
| Back-bar and service strip | **ESTIMATED:** staff passage clear width 0.90; shelving D 0.30, H 2.40; bar/front-to-back-wall zone D 2.50 including curve allowance. Oven placeholder W 1.30 × D 1.10 × H 1.30; provisional mouth W 0.60 × H 0.35. | Dark shelves, pale oven-like volume and upright glazed cabinet; do not infer kitchen connectivity. The oven depth would require an unmeasured alcove/return beyond the shallow shelf strip. Defer its placement until both identity and alcove are confirmed; never consume the staff passage to force it to fit. |
| Entry door/glazing assembly | **ESTIMATED:** assembly W 2.20 × H 2.40 × frame D 0.06; nominal operable leaf W 1.00; frame face 0.045; glazed thickness 0.010. Plausible assembly W 1.80–2.80. | Dark framed glazed opening. Split into configurable leaf and fixed sidelights; hinged/sliding arrangement and actual clear opening remain unknown. Do not commit a double-door configuration from the photos alone. |
| Entrance steps and landing | **ESTIMATED:** prototype of three risers at H 0.16 each, total rise 0.48; each tread run 0.38, stair run 1.14; stair W 3.20; landing D 1.10; nosing 0.025; recessed LED channel H 0.015. Plausible stair W 2.80–4.00. | Three-riser prototype only: photo 1 may include additional threshold/platform changes. Broad lower platform and asymmetric planting edges should stay editable. Obtain every tread/riser measurement before final modeling. |
| Visible facade/entry bay | **ESTIMATED:** W 5.50 × H 3.80; stone facing thickness 0.03; canopy projection 1.10; sign fascia H 0.65; leaf-pattern right strip W 0.45, top strip H 0.45; large letter H 0.45 and depth 0.04. Plausible bay W 4.50–7.00, H 3.40–4.50. | This estimates only the photographed entry composition, not the entire building frontage. Entry glazing is toward the left of this local bay, stone/logo wall toward the right. Preserve that asymmetry. |
| Window and TV-wall details | **ESTIMATED:** glazing H 2.45, mullion face W 0.045; repeated window bay W 1.20; wood panel zone W 1.60 × H 2.95; TV W 1.05 × H 0.60 with center H 1.65. | Window panels and corner orientation remain adjustable. Dark wall inset is decorative until its function is confirmed. |
| Floor and ceiling details | **ESTIMATED:** floor module 1.20 × 0.60 with joint W 0.003; ceiling recess drop 0.12, cove lip 0.08; slot W 0.035. | Tile module especially uncertain. Run the longer tile direction along the proposed room depth as an initial hypothesis. Ceiling outline should follow the room/bar composition rather than a perfect oval. |

## Proposed floor plan and zones

**ESTIMATED room blockout:** internal width 8.40 × depth 14.00, finished ceiling height 2.95; plausible width 7.00–10.00, depth 11.00–17.00 and height 2.70–3.30. This scale is inferred from furniture proportions, not recovered from a calibrated photograph. Exterior steps are outside this room rectangle.

Coordinate convention: front-left inside corner is the origin. Plan x increases to the right, plan depth d increases toward the rear; vertical height is y. A future 3D scene can map depth to z = -d. These are local axes, not compass directions. Room depth and column positions remain provisional.

The following is a **proposed adjacency/blockout**, not a reconstruction claiming that all views have been registered. Bar-at-right comes from photo 2. The front-right window corner and left banquette wall are hypotheses to be checked. Photo 4 proves a local window/TV/bench relationship, not this global location. Symbols are illustrative and do not establish table count or capacity.

```text
                         REAR: unsurveyed boundary
           <-------- ESTIMATED internal width 8.40 m -------->
           +------------------------------------------------+
 d=14.00   | Unsurveyed rear / service connection UNKNOWN    |
           |                                                |
           | BB   [T]       . . aisle . .   )bar | shelves   |
           | BB             .           .   )    | oven?     |
           | BB   [T]       .           .   )    | staff      |
           | BB        C?   .           .   )    | passage    |
           | BB             .           .   )    |            |
           | BB   [T]       .           .   )    |            |
           |                                                |
           |      C?  DDD   . . aisle . .       [T]     WW  |
           |   [T]          .           .       BB/TV?  WW  |
           |                .           .               WW  |
 d=0.00    +--- ENTRY / clear landing ---- stone/logo wall --+
                         exterior landing
                        wide stepped approach
                                 STREET

 BB = banquette hypothesis     [T] = illustrative table group
 C? = provisional column       DDD = divider
 WW = window-side hypothesis   ) = curved bar front
```

Zone coordinates below are **ESTIMATED meters**, intended to make the blockout consistent. Zones are planning envelopes; overlapping zones indicate shared circulation, not overlapping solid objects.

| Zone | ESTIMATED bounds (x, d) | Intended use and evidence |
| --- | --- | --- |
| Entrance | **ESTIMATED:** x 1.00–4.00, d 0.00–2.20; door assembly x 1.40–3.60 at d 0.00. | Keep the arrival area clear. Door lies left of the local stone/logo wall, as in photo 1. Facade bay and room frontage need not have identical widths. |
| Main hall | **ESTIMATED:** x 0.80–5.90, d 2.20–13.20. | Dining clusters around a continuous aisle. Test table envelopes and occupied chair positions before deciding capacity. |
| Main circulation | **ESTIMATED:** x 3.80–5.00, d 0.00–13.20; nominal clear width 1.20. | Connect entrance to dining/bar area. Reserve a provisional 0.90 secondary passage where feasible; neither value certifies regulatory compliance or reflects a site measurement. |
| Bar and rear service strip | **ESTIMATED:** x 5.90–8.40, d 5.80–12.30. | Nominal bar length 6.50 along depth. Counter envelope x 5.90–6.90 includes its 0.30 bow allowance; staff passage x 6.90–7.80; back-bar strip x 7.80–8.40. Curve the front within its envelope rather than into the aisle. The oven symbol denotes an observed feature with unresolved alcove placement, not a fitted appliance footprint. |
| Banquette wall hypothesis | **ESTIMATED:** x 0.00–0.65, d 4.50–12.90. | Reserve a left-wall modular run, but confirm whether seating actually occupies this wall. Tables extend into the main hall. |
| Window-side corner hypothesis | **ESTIMATED:** x 6.20–8.40, d 1.00–5.50; glazing on the right boundary. | Dining/bench corner ending before bar service strip. Locate TV wall at its inner end provisionally; exact return wall and glazing lengths unknown. |
| Divider and column anchors | **ESTIMATED:** divider center (2.80, 4.00), long axis along x; column centers (1.30, 4.00) and (1.30, 8.00). | These are replaceable layout anchors, not surveyed positions or confirmed column count. Keep divider outside the main aisle. |

There is insufficient evidence to assign the kitchen, toilets, emergency exits, outdoor dining, rear walls, or total seating count. Leave unobserved areas as neutral boundaries until surveyed. No generated table/seat IDs should become reservation inventory without a confirmed plan. After approval, encode measured/approved geometry in `packages/layout/restaurant-layout.json`; that file remains the sole implemented geometry source, and this brief remains supporting visual documentation.

## Lighting plan

All temperatures and intensities below are proposed artistic targets, not measured fixture specifications. All placement dimensions are **ESTIMATED**. Provide a neutral daylight inspection look and a warm evening restaurant look, using the same materials.

| Layer | Proposed color temperature | Placement and treatment |
| --- | --- | --- |
| Ambient/daylight | 5500–6500 K daylight with neutral interior fill | Broad light from the verified glazing, with actual orientation to be confirmed. Low-cost environment/hemisphere fill should keep dark chairs readable without washing out cream surfaces. |
| Ceiling cove LED | 2800–3000 K | Follow the elongated rounded recess seen in photos 2 and 5. **ESTIMATED:** initial loop envelope 6.00 × 10.00, corner radius 1.20, at H 2.83; adjust to bar fascia and measured ceiling. Continuous warm edge, no isolated bright dots. |
| Recessed spots | 3000–3500 K | Small paired downlights along ceiling circulation/dining lines. **ESTIMATED:** fixture diameter 0.07; pair spacing 0.18; repeated groups about 1.80–2.40 apart at H 2.90. Count/layout unverified. Model luminous apertures; use only a few actual light sources. |
| Bar globe pendants | 2700–3000 K | Warm opal globes along the service area. **ESTIMATED:** diameter 0.18–0.24, globe centers H 2.05–2.25, spacing 0.85–1.15. Fixture count unknown; do not duplicate reflected globes as extra fittings. |
| Column/wall accents | 2700–3000 K | A small textured fixture is visible near a column in photo 3; treat as a secondary accent pending confirmation. Metal bands should catch nearby light rather than emit light. |
| Entrance canopy and leaf screen | 2400–2700 K | Warm concealed source behind leaf cutouts, thin canopy-edge line, and small downlights under the canopy. Preserve dark cutout silhouettes against glowing openings. |
| Step LEDs | 2200–2500 K | Amber line under selected visible nosings/recesses. **ESTIMATED:** source inset 0.025 behind the edge. Photo 1 does not prove every step is lit; confirm the count. |
| Signs | 2700–3000 K | Gold exterior letters and pale warm inner-wall logo. Confirm whether large letters are internally lit, halo-lit, or lit from the canopy before finalizing construction. |

For an initial evening look, target a moderate visual hierarchy: table surfaces readable, bar/signs brighter, glazing dark but not opaque black. Do not claim calibrated lux values from photographs. Avoid strong bloom that erases flutes, tufting or leaf details. Use emissive strips/globes plus baked or inexpensive fill; reserve dynamic shadows for a small number of important sources. Glass and glossy tops need a restrained shared reflection source rather than expensive per-table reflections.

## Modeling priorities and delivery constraints

1. Resolve room envelope, door/window positions, bar footprint, columns and circulation first. Use editable primitives while dimensions remain uncertain.
2. Match chair side silhouette and exposed wood supports, table proportions, divider outer rings/middle arch, bar flutes and curved ceiling line. These details carry recognition more than clutter does.
3. Use shared materials and instanced chairs, tables and repeatable banquette modules. Use normal maps for small flutes/ribs; retain geometry only where it changes silhouettes. Simplify shelves and place settings.
4. Keep original reference photos outside runtime/public assets; do not bundle them or fetch them during normal use. Their combined size is 514,173 bytes, but that does not reserve application download budget. Initial usable web download must remain strictly below 3 MB including all required assets.
5. Keep the scene free of photographed people and interface overlays. Use clean reconstructed materials rather than projecting whole photos onto objects. Create no new application code or runtime geometry in this documentation task.
6. Preserve authentic upholstery/material colors when adding future booking indicators. A separate outline/marker can indicate unavailable seats; actual seat availability must come from the database design in [architecture.md](architecture.md), not from this illustrative floor plan.

## Questions and measurements needed

Answer the first five before treating the blockout as an approved room layout. A rough dimensioned sketch is sufficient to begin; mark unknown values explicitly. No credentials are needed.

1. **Room and orientation:** What are the internal width, depth and finished ceiling height? On a top-down sketch, where are the entrance, bar, windows, TV wall, benches, kitchen/service opening and other room boundaries? In which direction was each interior photo taken?
2. **Actual seating inventory:** How many tables exist, what are their top sizes and normal chair counts, and which tables can move or join? Which banquette positions are individually reservable, and are any seats permanently unavailable?
3. **Fixed elements:** What are the column count, center-to-wall distances, cross-sections and band heights? Where is each divider, and what are its overall width/height and distances to nearby columns/walls? Confirm two outer rings versus a center ring.
4. **Bar and glazing:** What are the bar length, counter height/depth, curve/end-return dimensions and staff-passage width? Where does the bar start/end relative to the entrance? Give window widths, heights and corner returns, plus door clear width, height and opening direction/type. Is the pale form behind the bar a pizza oven?
5. **Entrance:** What are the entry-bay width/height, canopy projection, number of actual risers, each riser height/tread depth, landing size, stair width and threshold height? Which step edges are illuminated?
6. **Furniture scale:** Can you measure one chair's overall width/depth/height and seat height, one representative four-seat table, and one bench module's width/depth/seat height? Are chair covers fabric or leatherette? Are tabletops glass, stone, laminate, or another material?
7. **Finish and fixture details:** What is one floor tile's size and material? Are the bar flutes gray-green or cream in neutral daylight? Confirm column shape and lower band location, pendant count, ceiling-recess outline, fixture temperatures if known, and whether large sign letters glow internally or from behind.
8. **Current layout and coverage:** Do all five photos show the current arrangement? Which areas must the walkthrough include: interior only, entrance steps, exterior planting, terrace, or other spaces? Identify any rearrangements or hidden obstacles that the photos omit.
9. **Additional visual evidence:** If available, provide a straight-on divider view, a full bar view, a neutral-daylight material close-up, and wide views toward each wall. A dimensioned sketch and one known length in each view would reduce scale uncertainty substantially.

After these answers, the next step is to revise and approve the dimensional plan before implementing the layout source. Stop after this specification task; do not begin modeling or scaffolding without authorization.
