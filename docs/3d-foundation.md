# Procedural 3D foundation

Run `npm run dev` and open `http://127.0.0.1:5173/walkthrough`. The public preview does not require sign-in or a running database. The landing page links to it. The scene is lazy-loaded, so visiting the login or availability page does not download the 3D renderer.

## Scope and geometry

`packages/layout/restaurant-layout.json` remains the single geometry source. Its new `foundation` section records the estimated floor construction, tile dimensions, wall thickness, right-side window opening, glazing sections, ceiling spline, cove profile, flutes, fixture positions, camera bounds and renderer settings. Existing room, door and column dimensions are reused. No seat IDs, table positions or reservation inventory changed; the SQL seed remains identical.

The room is 8.40 × 14.00 m with a 2.95 m upper ceiling. The main ceiling sits one JSON-defined drop below it. A triangulated ceiling surface has a real hole for the rounded, elongated recess; a raised cap and vertical lining close it. A continuous emissive tube follows the inset spline. The outline is intentionally adjustable and is not presented as a surveyed perfect ellipse. Column top bands terminate at the visible ceiling plane; structural cores continue above it.

Walls are divided around the entry and window opening, rather than placing glass over solid walls. The door prototype has one nominal operable leaf and a fixed sidelight; it is static. Fluted capsule columns and trim also derive from JSON. Geometry code contains construction algorithms and tessellation choices, not independently authored room coordinates. Update the JSON when measurements become available. All dimensions and placements remain **ESTIMATED**, with production approval still false.

The foundation implements the architectural shell and fixture prototypes. Reusable furnishings, bar modeling and a gallery of the exterior steps/facade are now described in [parametric components](3d-components.md). Seat picking and first-person navigation remain future work. The existing fixtures light the bar zone. The dark window view is a simplified background, not an inferred exterior environment.

## Materials and light

The travertine-look floor uses a deterministic, runtime-generated 256 × 256 canvas color map and bump map. Tile spacing/joints, seed, resolution and relief come from the JSON; long soft mineral bands and small pores provide low-contrast variation. No image files are fetched. Material colors/roughness/metalness follow the design-spec palette.

A small procedural gradient supplies a shared reflection environment without an HDR download. It helps cream plaster remain neutral and copper bands reflect light. The source is lighting data, not a photographic reconstruction. Emissive LED tubes and opal globes are supplemented by inexpensive real lights; emission alone is not claimed to provide global illumination.

Daylight and evening presets share the same geometry and materials. The artistic targets are neutral 6000 K ambient/daylight, 2900 K cove light, 3200 K recessed spots and 2800 K globes. Only four spot groups and two pendant positions create local lights; the remaining apertures/globes are emissive meshes. Temperatures and intensities are visual targets, not measured lux values.

## Rendering and controls

- React Three Fiber Canvas with Suspense, an HTML loading state, and a readable WebGL failure fallback.
- Drei OrbitControls for orbit, zoom and pan, constrained to the JSON room bounds. Damping is disabled so a drag does not keep scheduling frames after input ends, especially on slower GPUs. Reset repositions the existing camera without rebuilding the WebGL context. This is an inspection camera, not collision-aware walking.
- ACES filmic tone mapping and sRGB output. A half-float composer uses a restrained thresholded bloom and final output conversion. No external postprocessing package is required.
- DPR is clamped to 1–1.5. One 1024-square directional shadow map covers useful architectural shadows; it is cached because the shell and lights are static. Spot and pendant lights do not cast shadows. Future moving objects must explicitly invalidate this cached shadow map.
- Rendering is on demand and pauses in hidden tabs. The debug overlay reports rendered FPS, last-frame draw calls (including postprocessing and any shadow pass), triangle count and DPR. Zero FPS marked `idle` means the static scene is not consuming render frames. Its half-second diagnostics timer does not request GPU frames.
- Low-power mode sets DPR to 1 and disables bloom and shadows. Debug is available through its toggle, enabled by default in development, or enabled in a production URL with `?debug=1`.

## Budget and validation

No GLB, downloaded texture, external font, HDR file or other network asset is used by the scene. Runtime-generated textures consume GPU memory but add no texture download. `npm run build` checks the gzip size of the **entire** output, including all lazy chunks, against 3,000,000 bytes. It also rejects individual texture files of 150,000 bytes or more if assets are added later.

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e`. Geometry tests verify openings, finite profiles, a closed in-bounds LED loop and the triangulated recess. The unchanged canonical seat seed is checked by existing tests. Chromium tests render the scene, exercise both lighting presets, verify the DPR clamp and lower draw count in low-power mode, reset the view, and simulate WebGL failure. Local screenshots are written under ignored `apps/web/test-results` for visual review. Automated browser FPS is not a claim about performance on a user's GPU.

No cloud migration, credentials, service configuration or deployment is required by this change. Interactive booking work requires a separate instruction.
