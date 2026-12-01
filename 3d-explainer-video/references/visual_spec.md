# 3D Explainer Video — Visual & Technical Specification

Reference specification for all 4 stages of the **3D Explainer Video** (3D + 3Blue1Brown-style Motion Graphics Shorts) pipeline.

---

## 1. Frame Format, Layout Archetypes & Safe Zones

| Property | Value | Notes |
| :--- | :--- | :--- |
| Resolution | `1080 x 1920` (9:16) | Exact viewport & render target (`deviceScaleFactor: 1`) |
| Frame Rate | `60 fps` | Frame-accurate seekable `t = frame / 60` |
| Color Space | Rec. 709 (`bt709`), sRGB UI | Pixel format `yuv420p` for delivery |
| Target Length | `35–45 s` | `2100–2700` frames at `60 fps` |

### Vertical Layout Archetypes (`0..1920px`, `x: 64..1016px`)

Never leave a small 3D diorama stranded in an empty void. Every beat must declare a `layout_archetype` (or inherit the Short's top-level `layout_archetype`) so Stage 2 3D framing (`createBeatCameraRig` via `camera.setViewOffset`) and Stage 3 motion graphics (`zone_overlays[]`) fill `y = 48..1340px` without colliding with captions or Shorts UI:

| `layout_archetype` | Vertical Zone Partition (`y` in `px`) | 3D Optical `centerY` | Best For |
| :--- | :--- | :--- | :--- |
| **`hero_with_deck`** | `top_zone`: `48..240` (`h=192`)<br>`center_3d`: `256..960` (`h=704`)<br>`lower_deck`: `976..1336` (`h=360`) | `608px` | 3-tier layout: floating thesis header top, 3D hero mid, live SVG chart or compact metric deck below |
| **`split_compare`** | `top_zone`: `48..220` (`h=172`)<br>`upper_stage`: `236..772` (`h=536`)<br>`lower_stage`: `796..1336` (`h=540`) | `504px` | Contrast beats (Naive vs Optimal, Before vs After): 3D upper stage + Stage 3 `split_card`/chart lower stage (never use multi-viewport `setScissor` with `EffectComposer`) |
| **`equation_focus`** | `top_zone` (math stage): `64..540` (`h=476`)<br>`center_3d`: `556..1336` (`h=780`) | `946px` | 3B1B-style equation derivation/highlighting synced with a 3D geometric twin below |
| **`full_bleed_3d`** | `top_zone` (float): `48..200` (`h=152`)<br>`center_3d`: `160..1340` (`h=1180`) | `750px` | Dramatic `0–2.5s` hooks, close-up camera dives, full-frame manifold folds or architectural reveals |
| **`bento_grid`** | `top_zone`: `48..220` (`h=172`)<br>`mid_left` / `mid_right`: `236..760` (`460x524` cols)<br>`lower_deck`: `784..1336` (`h=552`) | `504px` | Multi-metric breakdowns combining a compact 3D view with truth tables or scaling curves |

- **Top Progress Bar:** `y = 0..4px`, gradient derived from the video's active primary accent over a subtle slate track.
- **Captions Band:** `y = 1420px` default (`y = 960px` optional `caption_slot: "split_seam"`), dynamically enforcing **`>= 24px` clearance** below active `lower_deck` / `lower_stage` overlays (`y <= 1336px`).
- **Bottom Exclusion Zone:** `y = 1580..1920px` — **never** place essential 3D geometry, charts, callouts, or captions here (covered by Shorts title/handle/buttons).

---

## 2. Educational Real-World Grounding, 3-Layer Depth & People Scale

### Real-World Educational Mandate
- Every Short must teach a clear **educational concept** using **concrete, recognizable real-world examples**—never abstract floating shapes stranded in an empty dark void.
- Ground physical, mechanical, architectural, biological, and everyday phenomena in tangible places and objects (e.g., pedestrians and an engineer on a steel truss bridge over a river, cyclists leaning into a banked asphalt curve, passengers on a train, sunlight hitting rooftop solar panels, ocean buoys riding swells).
- Blend **realistic PBR environments** (`createGroundStage`, `createInstancedScatter`, CC0 textures/models) with **high-contrast 3B1B math/vector overlays** (`StrokeRibbon`, `VectorArrow`, `AngleArc`, `Overlay2D`, and dark frosted-glass Stage 3 cards) so the educational mechanism is crystal clear against real-world scenery.

### 3-Layer Depth & Silhouette Hierarchy
- **Foreground layer:** Subtle framing or parallax cue (e.g., railing edge, foreground foliage, close-up fastener, atmospheric dust/bokeh) that gives the frame cinematic depth without obscuring the hero.
- **Midground hero:** Occupies **35–55%** of the active 3D safe zone with clean silhouette separation from the background (rim/kicker lighting, subtle atmospheric fog, complementary color contrast).
- **Grounded background:** Real PBR terrain/stage, horizon, sky dome, or architectural context—never a flat void behind a physical object.

### People & Human Scale (`createHumanFigure`)
- Include people in real-world scenes whenever human scale, everyday interaction, safety, ergonomics, or storytelling makes the concept click (e.g., a person walking across a bridge, an engineer with a hard hat inspecting a beam, a commuter, a cyclist, or spectators).
- Use `createHumanFigure({ height, pose, walkPhase, clothingColor, pantsColor, hat, safetyVest })` from `three_studio_kit.mjs` (or CC0 human `.glb` models via `loadCC0Model`), and animate `setPose(pose, phase)` smoothly inside `renderAtTime(t)`.

### Bespoke Subject-Matched Color Storytelling (No Cookie-Cutter Palettes)
Do **not** reuse the same `#38BDF8` cyan + `#FF4D5A` red palette on every video. Select a **fresh, cohesive color story** suited to the topic and lighting mood, while maintaining high contrast for readability:

| Example Mood / Subject | Lighting / Atmosphere | Primary Accent | Contrast / Force Accent | Resolution / Valid Accent |
| :--- | :--- | :--- | :--- | :--- |
| **Sunlit Civil / Structural** | `outdoor_daylight` | Cobalt `#2563EB` or Sky `#38BDF8` | Safety Orange `#F97316` | Emerald `#10B981` |
| **Golden-Hour Architecture / Nature** | `outdoor_golden_hour` | Warm Amber `#F59E0B` | Terracotta / Crimson `#EF4444` | Teal `#14B8A6` |
| **Coastal / Storm / Aerodynamics** | `outdoor_overcast` | Electric Cyan `#06B6D4` | Coral `#FB7185` | Mint `#34D399` |
| **Precision Mechanics / Optics** | `outdoor_daylight` or `studio_dark` | Violet `#A78BFA` or Gold `#EAB308` | Vermilion `#FF4D5A` | Jade `#22C55E` |
| **Microscopic / Algorithms / Quantum** | `studio_dark` (`#070A12` / `#0B1020`) | Indigo `#818CF8` or Cyan `#38BDF8` | Magenta `#F43F5E` | Lime/Mint `#34D399` |

- **Readability Invariants (All Palettes):**
  - Stage 3 dark frosted-glass cards use `rgba(10, 15, 28, 0.82)` so `#F8FAFC` text and vector curves remain razor-sharp over bright outdoor skies.
  - Floating headers and captions use subtle dark radial scrims or crisp drop shadows so text never washes out against clouds or sunlit surfaces.

### Banned Untextured Primitives & Surface Craft Mandate
- **NEVER** ship bare untextured `BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, or sharp un-beveled `90°` extrusions as hero props or environments.
- **Hero Assemblies:** Build multi-part sculpted/machined assemblies using `createBeveledProfileMesh` (chamfers, lathe hub collars, recessed grooves, hex socket fasteners, surface wear/roughness variation) or verified CC0 `.glb`/`.gltf` models via `loadCC0Model(...)`.
- **Full PBR Materials:** Every hero surface and ground stage must use `loadPBRMaterial(assetPathOrMaps, { repeat, roughnessScale, normalScale, displacementScale, triplanar })` (with `anisotropy = 8`, `map` in sRGB, `normalMap`/`roughnessMap`/`aoMap` linear, automatic `uv1`/`uv2` via `ensureUv2`, or `triplanar: true` for seamless extrusion faces).
- **Grounded Real-World Micro-Environments:** Construct a grounded stage using `createGroundStage(...)` + `createInstancedScatter(...)` with real CC0 PBR textures (`cobblestone`, `grass`, `asphalt`, `wood`, `stone`, `metal`) and seamlessly integrate glowing 3B1B overlays (`StrokeRibbon`, `VectorArrow`, cross-section cutaways, `AngleArc`, `Overlay2D`) onto the physical 3D world. Ensure all resting objects make clean ground contact with soft shadows (zero floating props).

### Offline CC0 Asset Pipeline (`fetch_cc0_asset.mjs`)
- Search and cache 100% **CC0 Public Domain** PBR textures, HDRIs, and `.glb`/`.gltf` models from Poly Haven and ambientCG before running Stage 2:
  ```bash
  node .agents/skills/3d-explainer-video/scripts/fetch_cc0_asset.mjs search --type texture --q "cobblestone"
  node .agents/skills/3d-explainer-video/scripts/fetch_cc0_asset.mjs fetch --source ambientcg --id PavingStones081 --res 1k
  ```
- Cached assets live in `.agents/skills/3d-explainer-video/assets/cc0_cache/` (atomic lock-safe for parallel `/video-swarm` workers) and are served offline during capture at `/__skill_assets__/cc0_cache/...` (alongside local `<topic-slug>/assets/`).
- If an offline environment blocks API downloads, pass `"procedural:brushed_metal"`, `"procedural:cobblestone"`, `"procedural:wood"`, `"procedural:grass"`, `"procedural:soil"`, `"procedural:asphalt"`, `"procedural:concrete"`, or `"procedural:fabric"` to `loadPBRMaterial` (backed by `createProceduralPBRMaps`).

---

## 3. Realistic Outdoor & Studio Lighting, PMREM IBL & Headless WebGL Guardrails

- **Outdoor Realistic Lighting (`createOutdoorEnvironment(renderer, scene, opts)` — Default for Real-World Scenes):**
  - Renders a physically-inspired atmospheric sky dome (`preset: "daylight" | "golden_hour" | "overcast"`) with sun disc, horizon scattering, subtle drifting clouds, matching `THREE.FogExp2`, and `PMREMGenerator` sky/ground-bounce IBL (or a cached CC0 outdoor `.hdr`/`.exr` via `hdrUrl`).
  - Uses a warm directional sun (`THREE.PCFShadowMap`, `shadowMapSize: 2048`, `shadowBounds: 14`), natural sky-to-earth `HemisphereLight`, and cool sky bounce fill so outdoor scenes look sunlit, grounded, and dimensional rather than dark/neon.
- **Studio IBL & Shadows (`createStudioEnvironment(renderer, scene, opts)` — For Microscopic / Abstract Scenes):**
  - Generates `scene.environment` via `PMREMGenerator` from either a cached CC0 `.hdr`/`.exr` (`HDRLoader`/`EXRLoader`) or the calibrated procedural studio light-tent (cool overhead canopy, warm key softbox, opposing rim cards).
  - Enables `THREE.PCFShadowMap` (`PCFSoftShadowMap` is deprecated in newer Three.js releases) and `THREE.ACESFilmicToneMapping` (`toneMappingExposure: 1.15`).
  - Use `MeshPhysicalMaterial` (`clearcoat`, `transmission`, `ior`, `sheen`) for glass, lenses, varnished timber, lacquered surfaces, and composite blades.
- **Anti-Aliased Post Pipeline (`createStudioComposer(renderer, scene, camera, opts)`):**
  - Always uses a `HalfFloatType` `WebGLRenderTarget` with **`samples: 0`** (MSAA FBOs silently render an empty `[0,0,0,0]` framebuffer under headless Chromium ANGLE).
  - Chains `RenderPass` → `UnrealBloomPass` (`threshold >= 0.85`, `strength <= 0.40`; keep `strength <= 0.16` in outdoor daylight so skies/highlights stay crisp) → `SMAAPass` → `OutputPass` (or `OutputPass` → `ShaderPass(FXAAShader)` when `aa: "fxaa"`).
  - **`OutputPass` sRGB Guardrail:** When writing custom `ShaderMaterial` backdrops or void gradients, pass colors via `new THREE.Color(0x...)` uniforms rather than hardcoded GLSL sRGB floats, otherwise `OutputPass` gamma-lifts dark hues into washed-out navy.
- **Backdrops (`createStudioBackdrop(preset, palette)`):**
  - `outdoor_sky`, `outdoor_golden_hour`, and `outdoor_overcast` render full atmospheric sky domes + clouds + horizon fog.
  - `dot_lattice` renders soft circular glowing bokeh discs (custom shader, never raw square pixels); `horizon_band`, `void_vignette`, `infinite_grid`, and `polar_radar` remain available for studio/abstract scenes.

---

## 4. Stage 2 Engine Standards & Cinematography

### A. Three.js Frame-Accurate Seeking + 3Blue1Brown Toolkit Contract
Every Stage 2 `index.html` loads `<script src="segments.js"></script>` and imports Three.js + the local zero-CDN toolkit via `capture_threejs.mjs` virtual/HTTP mounts:

```html
<script type="importmap">
{
  "imports": {
    "three": "/__skill_vendor__/three/build/three.module.js",
    "three/addons/": "/__skill_vendor__/three/examples/jsm/",
    "studio-kit": "/__skill_resources__/three_studio_kit.mjs"
  }
}
</script>
```

- **Required Globals & Async Loading Gate:**
  - Initialize `window.READY = false;` before loading textures/HDRIs/models.
  - Wait for `THREE.LoadingManager` (plus `await loadPBRMaterial`, `await loadCC0Model`, `await createStudioEnvironment`, and `await composer.ready`), run `window.renderAtTime(0)`, and ONLY THEN set `window.READY = true`.
  - Expose `window.renderAtTime(t)` (`t` in `[0, window.TOTAL_DURATION]`), `window.TOTAL_DURATION`, and `window.renderSfxWav()` (`48 kHz` stereo `-1.0 dBFS` peak-normalized WAV base64 synced to `window.BEATS` and `state_changes`, keeping `2–5 kHz` clear for VO intelligibility).
- **3B1B Motion, Animation & Camera Grammar (`three_studio_kit.mjs`):**
  - `ManimEase`, `staggeredProgress`, `underdampedSpring`: smooth quintic eases, staggered cascades, anticipation, and damped spring impacts.
  - `StrokeRibbon`: miter-clamped antialiased polyline ribbon with `setProgress(u)`, `setWidthProfile(...)`, `setDash({ count, duty, speed })`, `setTime(t)`, and glowing leading tip flare.
  - `VectorArrow`: coherent 3D machined shaft + collar + chamfered cone head.
  - `AngleArc`, `DimensionBrace`, `AreaRibbon`, `CoordPlane2D`, `morphPolylines`, `morphGeometryAttributes`.
  - `createBeatCameraRig(beats, camera)`: Catmull-Rom / cubic Hermite camera splines with `push`, `pull`, `orbit`, `dolly`, `crane`, `arc`, `drift`, `impact_shake`, subtle breathing, and `setViewOffset` optical `centerY`. Motivate every camera move across varied shot scales (macro detail → 3/4 establishing → cutaway/X-ray → orthogonal proof → payoff reveal—never park at static `z ~ 8.5` all video).
  - `Overlay2D`: pure-SVG `leaderCallout()` (tightly anchored on both left/right sides with safe-zone clamping) and soft radial-gradient `spotlight()` + animated dashed reticle.
- **Topic-Matched Procedural SFX Design (`window.renderSfxWav()`):**
  - Tailor the WebAudio synthesis palette to the physical subject (e.g., resonant metal strikes/creaks for engineering, filtered noise/chimes for waves & optics, subtle air/water textures for nature, tactile glass ticks & warm chords for mathematical proofs) instead of using identical generic whooshes on every Short.
- **Frame-Accurate Seeking Rules (For Jitter-Free 60fps Capture):**
  - **Creative choices are non-deterministic** (every video invents fresh layout, palette, motion, camera grammar, and a unique `rng_seed`), while **frame rendering is seekable**:
  - **NEVER** hardcode beat start/end seconds or durations inside `index.html` (always derive from `window.BEATS` / `window.TOTAL_DURATION`).
  - **NEVER** make external HTTP/CDN requests during capture (all external URLs are blocked by `capture_threejs.mjs`).
  - **NEVER** call `requestAnimationFrame`, `setInterval`, `setTimeout`, `Date.now()`, `performance.now()`, `new THREE.Clock()`, or unseeded `Math.random()` inside `renderAtTime(t)`—use `mulberry32(RNG_SEED)` seeded uniquely per video so seeking to any timestamp `t` renders cleanly without frame jitter.

### B. Optional Preflight-Gated Engines (Blender / Manim)
- **Blender (`bpy`)**: When Geometry Nodes are requested (`command -v blender`), target `1080x1920 @ 60fps`, reuse `GN_NodeGrid`, `GN_PacketStream`, and `GN_GlowWire`, drive animations via `frame / 60.0` from `beat_sheet.json`, and save `//scene_built.blend`.
- **Manim (`ThreeDScene`)**: Only choose `"engine": "manim"` or `"hybrid"` if preflight confirms `manim` (+ `latex` and `dvisvgm` for `MathTex`) is installed on PATH. Read `beat_sheet.json` at render time and pace `self.play` / `self.wait` dynamically to exact `beat.end_sec` timestamps at `1080x1920 @ 60fps`.

---

## 5. Stage 3 Single-Source Motion Graphics & Kinetic Captions

Stage 3 uses the single-source renderer [resources/stage3_renderer.mjs](../resources/stage3_renderer.mjs) shared by [scripts/render_stage3.mjs](../scripts/render_stage3.mjs) and [resources/remotion/src/WaitWhyOverlay.tsx](../resources/remotion/src/WaitWhyOverlay.tsx):

- **Chrome Variants (`variant` / `chrome`: `"floating" | "compact" | "glass"`):**
  - `"floating"` (default for `thesis_header`): borderless typography over subtle radial scrim—eliminates boxy headers.
  - `"compact"` (default for `equation`, `metric_card`, small `truth_table`): content-hugging card centered in its zone—eliminates empty dead space inside `equation_focus` (`top_zone`) and `metric_card`.
  - `"glass"` (default for `line_chart`, `bar_compare`, `split_card`): full-width glassmorphic deck with staggered child choreography.
- **Zone Overlays (`zone_overlays[]`):**
  - `thesis_header`, `equation` (with spring-glow sheen sweeps on `\hl{id}{expr}`), `line_chart` (smooth cubic Bezier curves, gradient area fills, and live tracer readout badges), `bar_compare` (staggered bar & counter reveals), `metric_card`, `truth_table`, and `split_card`.
- **Automatic Clutter Suppression & Clearance:**
  - Automatically suppresses redundant beat chips and legacy `hud_badges` whenever `zone_overlays` frame a beat.
  - Dynamically enforces `>= 24px` caption clearance below `lower_deck` / `lower_stage` while keeping captions above `y = 1580px`.

---

## 6. Stage 3 Multi-Frame Motion, Occupancy & Contrast Linter (`--check`)

Automatically executed by `capture_threejs.mjs --all-beats --check` + `render_stage3.mjs --check`:
- **Multi-Frame Keyframe Sampling (`capture_threejs.mjs`):** Captures beat openings (`start_sec + 0.12s`), `state_changes[].at_sec + 0.15s` peaks, midpoints, beat exits (`end_sec - 0.12s`), and `0.25s` temporal delta pairs (`motion_delta_*_a`/`b`).
- **Per-frame Hard Fails:** dead/blank frame (`lumaStdDev < 2.5`), bloom blowout (`clippedWhite > 18%` or `meanLuma > 135` in `studio_dark` / `meanLuma > 215` in `outdoor_*`), bottom Shorts UI bleed (`y >= 1600` foreground `> 2%` in `studio_dark`), sparse safe-zone (`y: 240..1340` `< 1.8%` on hooks, `< 2.2%` on body), low center-band silhouette contrast (`ctrLumaStdDev < 6.0` or `p95 - p10 < 24`), or Stage 3 card-vs-caption clearance violation (`gap < 24px` or spill past `y = 1336`).
- **Video-wide Aggregate & Motion Gates:** average center band `>= 3.5%`; average outer bands `>= 2.5%` (`>= 1.5%` for `full_bleed_3d`); non-zero Stage 3 non-caption pixel delta; and non-frozen temporal inter-frame 3D motion (`>= 0.25%` changed pixels across `0.25s` delta pairs).

---

## 7. Stage 4 Audio & Delivery Mastering

- High-pass voiceover at `80 Hz`; mix procedural SFX beneath VO (`-18 dB` typical bed).
- Two-pass EBU R128 loudness normalization (`loudnorm=I=-14:TP=-1.5:LRA=11`) to **`-14.0 LUFS`**, `48 kHz` stereo.
- Master container: `MP4` (`libx264`, `yuv420p`, `60 fps`, `crf 16–18`, `bt709`, `AAC 256k`, `+faststart`) or optional ProRes 422 HQ `.mov` (`pcm_s24le`).
