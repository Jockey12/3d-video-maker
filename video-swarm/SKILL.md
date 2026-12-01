---
name: video-swarm
description: Multi-agent /swarm orchestrator that wraps the 3d-explainer-video skill to non-deterministically ideate, build, render, and verify N isolated, genuinely distinct 3D + 3Blue1Brown-style motion-graphics explainer Shorts in parallel, waits for user voiceover audio clips to sync and master final videos, and outputs a custom thumbnail, title, and description per finished Short. Use when creating multiple Shorts in batch via /video-swarm.
---

# Video Swarm Orchestrator

Orchestrate parallel creation of `N` genuinely original, non-overlapping 3D + motion-graphics explainer Shorts using `/swarm` while delegating **all** scripting, 3D/SVG scene, SFX, Stage 3 motion-graphics, and mastering rules to [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md).

## Coordinator Rules

- Load and follow the built-in `swarm` skill for board coordination (`swarm`, `post_message`, `read_board`, `swarm_wait`).
- **Do not** write scripts, Three.js code, or run video renders yourself—delegate all technical work to `@ideator`, `@worker-1`..`@worker-N`, and `@verifier`.
- Always spawn workers with `workspace: "inherit"` so every agent shares `./swarm-state/`, `./output/`, `./creative_history.json`, and `.agents/skills/3d-explainer-video/`, while enforcing strict per-video directory isolation inside `./work/video-[i]/`.
- Never duplicate domain rules from [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md); instruct workers to read and follow it directly.
- **Automatic subagent shutdown**: Shut down finished subagents/workers immediately via `swarm{action:"kill", name:"..."}` whenever their phase or the overall job is done—never leave completed subagents running/waiting after verification or ask the user whether to shut them down.

---

## Step 0: Dynamic Count, Environment & History Sync

Parse the user's request before launching the swarm:
1. **Target count `N`**: Extract the integer count of videos requested (default to `3` if unspecified).
2. **Theme / constraints**: Extract any topic focus, series theme, engine preference, or `--preview-video` opt-in (default is fast pre-VO `--all-beats --check` keyframes; only render pre-VO silent MP4s if `--preview-video` is explicitly requested).
3. **Initialize directories**: Ensure `./swarm-state/`, `./work/`, and `./output/` exist, and create `./swarm-state/notes.md` with a brief header (`# Swarm Shared Notes`) if missing. Remind workers to prepend `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"` in command shells on macOS.
4. **YouTube RSS, Creative History & Local Folder Deduplication Sync**:
   - Check `.agents/skills/video-swarm/youtube_channel.json` (or any `@handle` / `UC...` Channel ID the user included in the prompt).
   - If a channel is configured (or provided in the prompt), run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (adding `--handle <@handle> --save` or `--channel-id <UC...> --save` on first setup) to populate `./swarm-state/youtube_history.json`. (Because this hits `youtube.com`, run that single sync command with network access if needed.)
   - If `youtube_channel.json` is empty and no channel was provided, ask the user once for their YouTube `@handle` or `UC...` Channel ID (or proceed without RSS sync if they prefer to skip).
   - Remember that YouTube RSS **only** lists publicly published uploads—private, unlisted, and scheduled videos must be caught by scanning local working folders (`./work/*/beat_sheet.json`, `./output/`, `./swarm-state/manifest.json`, `./creative_history.json`, and root topic folders).

Name the swarm via `swarm{action:"title", title:"video-swarm (<N> videos)"}` (and add `narrator` / `monitor` only if `swarm_narrator` / `swarm_monitor` appear in your skill list, per `/swarm`).

---

## Phase 1 — Non-Deterministic Ideation & Creative Divergence Matrix

- **Token-Efficient Small-Batch Fast Path (`N <= 3`):** The coordinator may execute Phase 1 ideation directly (reading *only* `./creative_history.json`, `./swarm-state/youtube_history.json`, and existing titles/manifests—never full `index.html` files) to save a full subagent lifecycle.
- **Large-Batch Path (`N >= 4`):** Spawn a single `@ideator` worker (and shut it down immediately once `manifest.json` is written).
- **Ideation Assignment**:
  1. Read `.agents/skills/3d-explainer-video/SKILL.md`, `references/visual_spec.md`, and `references/stage_schemas.md` to follow its Creative Divergence Engine, Factual Accuracy & Double-Check Gate, high-retention scriptwriting, realistic PBR craft, layout archetype, and duration guidelines.
  2. **Exhaustive deduplication & freshness scan**: Inspect ALL local working folders (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`, `./work/*/beat_sheet.json`, `./work/*/script.txt`, `./output/*-meta.md`), `./swarm-state/manifest.json`, `./creative_history.json`, and `./swarm-state/youtube_history.json` so no generated concept overlaps any existing topic, underlying mechanism, metaphor, or hook.
  3. **Divergent Brainstorm (`>= 2N` candidates -> pick best `N`)**: First brainstorm at least `2N` genuinely fresh, non-obvious **educational** concepts across orthogonal domains (everyday engineering, optics/acoustics, biomechanics/nature, civil architecture, computing/algorithms, earth/atmosphere/space, materials science, probability/geometry paradoxes) matching the user's theme/constraints—each anchored in a **concrete, recognizable real-world example** (never abstract geometry floating in a void). Discard textbook clichés and select the `N` most visually unforgettable, tactile, and counterintuitive concepts.
  4. **Enforce Batch-Wide Creative Diversity**: Assign every video a **distinct** `story_archetype` (`broken_intuition`, `live_stress_test`, `scale_dive`, `side_by_side_showdown`, `everyday_xray`, `historical_blunder`, `visual_proof`), distinct `hook_style` (banning *"Have you ever wondered..."*, *"Most people think..."*, *"Did you know..."*), distinct bespoke `color_story` (curated hex accents suited to each subject—never cloning the same palette across videos), distinct `sfx_palette`, unique `rng_seed`, cohesive `asset_plan`, realistic `lighting_mode` (`outdoor_daylight`, `outdoor_golden_hour`, `outdoor_overcast` by default for real-world scenes; `studio_dark` only for microscopic/subatomic/pure-software topics), `people_in_scene` (human scale via `createHumanFigure` or CC0 character models where helpful), varied shot-scale progression, and unique `visual_profile` so no two entries share the same `(backdrop_preset, signature_3d_motion)` or `(primary_archetype, signature_2d_primitive)` pair:
     ```json
     {
       "count": 3,
       "videos": [
         {
           "id": "video-1",
           "title": "Short descriptive title",
           "domain": "civil-engineering",
           "story_archetype": "side_by_side_showdown",
           "hook_style": "live_physical_failure",
           "concept": "Distinct educational core hook, real-world mechanism, and angle",
           "real_world_example": "Pedestrians and a safety-vested engineer on a steel Warren truss bridge spanning a sunlit canyon river",
           "lighting_mode": "outdoor_daylight",
           "color_story": {
             "name": "Sunlit Steel & Safety Orange",
             "primary": "#2563EB",
             "conflict": "#F97316",
             "resolve": "#10B981"
           },
           "sfx_palette": "steel_tension_creak_and_snap",
           "rng_seed": 8419273,
           "asset_plan": {
             "ground_stage": "cobblestone | grass | track_bed | asphalt | canyon_river | terrain | pedestal_plinth",
             "cc0_queries": ["cobblestone", "brushed_steel", "outdoor_hdri"],
             "hero_assemblies": ["Machined beveled truss span", "River pier & deck"],
             "people_in_scene": ["2 walking pedestrians (1.75m scale)", "1 engineer in hard hat & safety vest pointing at diagonal member"],
             "shot_progression": "Macro bevel close-up -> elevated 3/4 establishing -> cutaway X-ray -> orthogonal proof -> finale reveal",
             "3b1b_primitives": ["StrokeRibbon", "VectorArrow", "AngleArc", "Overlay2D"]
           },
           "visual_profile": {
             "backdrop_preset": "outdoor_sky | outdoor_golden_hour | outdoor_overcast | infinite_grid | polar_radar | dot_lattice | horizon_band | void_vignette",
             "primary_archetype": "hero_with_deck | split_compare | equation_focus | full_bleed_3d | bento_grid",
             "signature_2d_primitive": "line_chart | equation | bar_compare | truth_table | split_card",
             "signature_3d_motion": "polyline_morph | ribbon_draw | surface_fold | vector_field | lattice_wave"
           },
           "status": "pending",
           "outputPath": "./output/video-1.mp4"
         }
       ]
     }
     ```
  5. Write `./swarm-state/manifest.json`, append the `N` new creative fingerprints to `./creative_history.json` so future swarm runs never drift back into these concepts/styles, and post `@coordinator` with the `#seq` summary once written.

Wait for `@ideator` to finish and verify `./swarm-state/manifest.json` contains `N` valid entries with distinct concepts, `story_archetype`s, `color_story` palettes, `asset_plan`s, and `visual_profile` tuples before proceeding to Phase 2, then immediately shut down `@ideator` (`swarm{action:"kill", name:"ideator"}`).

---

## Phase 2 — Isolated Parallel Execution (`@worker-1` .. `@worker-N`)

Spawn `N` parallel workers (`worker-1` through `worker-N`, or `swarm{action:"add", name:"worker", tasks:[...], workspace:"inherit"}`), one per entry in `./swarm-state/manifest.json`.

Every worker's brief **must** enforce these rules:
1. **Strict workspace isolation**: Create and operate exclusively inside `./work/video-[i]/` (matching its `id`, e.g., `./work/video-1/`). Never read, write, copy, or delete inside any sibling `./work/video-[j]/`.
2. **Creative independence (zero templates or recycled scenes)**: Do not clone or copy scene code, RNG seeds, camera choreography, beat counts/durations, color palettes, or narration structures from existing workspace projects or sibling workers. Author each video's script, 3D visual metaphor, 3-layer spatial staging, `zone_overlays[]`, secondary animation life, and procedural SFX independently from its assigned `manifest.json` entry (`concept`, `story_archetype`, `hook_style`, `color_story`, `sfx_palette`, `rng_seed`, `asset_plan`, and `visual_profile`).
3. **Delegate to `3d-explainer-video`**: Read `.agents/skills/3d-explainer-video/SKILL.md` and its `references/` first, then execute **Stage 1** and **Stage 2 + Stage 3 Preview** inside `./work/video-[i]/`:
   - **Environment**: Prepend `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"` in command shells.
   - **Stage 1**: Write `./work/video-[i]/beat_sheet.json` (honoring its `story_archetype`, `hook_style`, `color_story`, `sfx_palette`, `rng_seed`, `visual_profile`, and `asset_plan` with varied camera shot scales across `4–8` beats), then run `sync_voiceover.mjs --init-only --out-dir ./work/video-[i]` to generate `segments.js`, estimated `word_timings.json`, and `script.txt`.
   - **CC0 Asset Caching**: Run `fetch_cc0_asset.mjs search` / `fetch` to cache the `asset_plan`'s CC0 PBR textures, HDRIs, or `.glb` models into `.agents/skills/3d-explainer-video/assets/cc0_cache/` (atomic file locks make parallel worker access completely safe; fall back to `createProceduralPBRMaps` / `"procedural:*"` if offline).
   - **Stage 2 (Realistic Outdoor/Studio PBR + People + 3B1B Toolkit + Topic-Matched SFX)**: Build `./work/video-[i]/index.html` dynamically driven by `segments.js` + `three_studio_kit.mjs` (imported via `/__skill_resources__/three_studio_kit.mjs` with `/__skill_assets__/` mounts—never external CDNs, never raw untextured primitives or sharp 90° extrusions, always using `loadPBRMaterial`, `createBeveledProfileMesh` / `loadCC0Model`, `createGroundStage` / `createInstancedScatter`, `createHumanFigure` for people & scale where planned, `createOutdoorEnvironment` or `createStudioEnvironment`, `createStudioComposer` with `samples: 0` and `THREE.PCFShadowMap`, `new THREE.Color(0x...)` uniforms for custom shaders under `OutputPass`, spline `createBeatCameraRig`, and topic-matched `OfflineAudioContext` `window.renderSfxWav()`). Ensure `THREE.LoadingManager` + `composer.ready` + `renderAtTime(0)` complete BEFORE setting `window.READY = true`.
   - **Fast Pre-VO Multi-Frame Preview & Automated Linter (No PNG Bloat in Worker Context)**:
     - Run `capture_threejs.mjs ./work/video-[i]/index.html --all-beats --check --sfx-out ./work/video-[i]/sfx_stem.wav`.
     - Run `render_stage3.mjs --checks-in ./work/video-[i]/checks --beats ./work/video-[i]/beat_sheet.json --words ./work/video-[i]/word_timings.json --check` to generate full composited Stage 3 beat frames in `./work/video-[i]/checks_stage3/` and pass the **Pixel-Occupancy, Contrast & Motion Linter**.
     - **Do not** load `checks_stage3/*.png` images into the worker's coding context—leave the 4-frame visual audit to the single disposable Phase 4 `@verifier` (Visual Critic) so worker contexts stay lean.
     - *(Only if `--preview-video` was requested by the user)*: Acquire `./swarm-state/render.lock`, render `base_3d.mp4` + `remotion_comp.mp4`, mux preview to `./output/video-[i].mp4`, and release `./swarm-state/render.lock`.
4. **Coordination & reporting**: Follow Phase 3 state/lock rules, then post `@coordinator` (referencing any `notes.md` additions) when `status` is `done` or `failed`.

---

## Phase 3 — Inter-Agent Coordination & Shared Memory (`./swarm-state/`)

All workers share `./swarm-state/` under these coordination protocols:

1. **Status Lifecycle in `manifest.json`**:
   - Each worker updates its own entry's `status` field through:
     `pending` -> `building` -> `rendering` -> `done` | `failed`
   - To prevent concurrent write collisions on `manifest.json`, workers must perform read-modify-write under a brief lock (`./swarm-state/manifest.lock`, atomic `mkdir`-based spin lock).
   - **Lock Hygiene**: Only set `OWN_LOCK=1` *after* `mkdir` succeeds so an `EXIT` trap never deletes another worker's active lock while waiting; parse `owner` timestamps/PIDs defensively; always release with `rm -rf` (never `rmdir`, which fails on non-empty lock dirs and leaves stale locks).
2. **Shared Learnings Log (`./swarm-state/notes.md`)**:
   - Workers should read `./swarm-state/notes.md` before starting Stage 2 and again right before rendering.
   - If a worker discovers a Playwright/Chromium/FFmpeg flag fix, Stage 3 layout tip, CC0 asset ID tip, or Three.js shader/timing workaround, it appends a concise bullet (tagged with `[video-i]`) to `./swarm-state/notes.md` so sibling workers avoid hitting the same issue. Keep `notes.md` strictly technical—never share creative templates, scene skeletons, or boilerplate scripts.
3. **Render Resource Guard (`./swarm-state/render.lock`)**:
   - Stage 1 scripting, CC0 asset caching (`fetch_cc0_asset.mjs` handles its own atomic cache locks), Stage 2 authoring, and lightweight `--all-beats --check` snapshots run **in parallel** across all `N` workers.
   - **Before** launching full 60fps MP4 capture (`capture_threejs.mjs --out`), Stage 3 full MP4 rendering (`render_stage3.mjs --video`), or FFmpeg encoding (`master_assemble.sh`), a worker **must** acquire `./swarm-state/render.lock` (following the lock hygiene rules above) and release it (`rm -rf ./swarm-state/render.lock` in `trap`/`finally`) immediately after finishing.

---

## Phase 4 — Pre-VO Visual Critic Audit & Voiceover Wait Gate (`@verifier`)

Once all `N` workers finish (`done` or `failed`), spawn **1 disposable `@verifier` (Visual Critic)** with a lean brief (never pass workers' `index.html` files or full skill docs):
- **Pre-VO Verifier Checks**:
  1. Confirm `./work/video-[i]/beat_sheet.json`, `./work/video-[i]/script.txt`, `./work/video-[i]/word_timings.json`, and `./work/video-[i]/sfx_stem.wav` all exist and are non-empty for every `i = 1..N`.
  2. Confirm `./work/video-[i]/checks/checks_manifest.json` and `./work/video-[i]/checks_stage3/stage3_*.png` exist and confirm the Stage 3 **Pixel-Occupancy, Contrast & Motion Linter** passed with zero failures.
  3. **4-Frame Visual Critic Inspection (Strict Cap = 4 PNGs per Video)**: Visually inspect *only* 4 high-signal frames per video (Hook opening `t = 0.12s`, core mechanism peak, busiest Stage 3 overlay/caption seam, and finale) in `./work/video-[i]/checks_stage3/` and return `PASS` or a max-5-bullet fix list per video covering:
     - **3-Second Scroll-Stop Power**: Opening frame is visually arresting and immediately intriguing even without audio.
     - **Educational Real-World Grounding & 3-Layer Depth**: Concrete real-world example, grounded PBR environment with foreground/midground/background depth, and natural human scale/people via `createHumanFigure` or CC0 models when planned.
     - **Surface & Silhouette Craft**: Realistic beveled/sculpted geometry and PBR texture fidelity (zero raw untextured boxes/cylinders/spheres or sharp 90° extrusions), crisp silhouette separation, and **zero UV stretching or clipped/floating props**.
     - **Lighting & Readability**: Realistic outdoor sun/sky/IBL lighting (`createOutdoorEnvironment`) or studio IBL depth (`studio_dark`), crisp anti-aliasing, clean `Overlay2D` callout anchoring on both left and right sides, readable Stage 3 cards/captions over bright skies, and `>= 24px` caption clearance below `lower_deck`.
  4. **Factual Accuracy Double-Check**: Verify that each video's `script.txt`, `beat_sheet.json`, on-screen labels/equations, and 3D visual depictions contain zero factual errors, unsupported numbers, or scientific misconceptions (per `3d-explainer-video/SKILL.md`).
  5. **Batch-Wide Creative Diversity Check**: Confirm scripts, `story_archetype`, `hook_style`, `color_story`, `sfx_palette`, `asset_plan`, `zone_overlays`, and `visual_profile` outputs are genuinely distinct across the batch (not cloned scripts, palettes, layouts, or duplicate renders).
  6. *(Only if `--preview-video` was used)*: Also `ffprobe` `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`).
  7. Report pass/fail details per video back to `@coordinator`.
- If any video fails verification, re-dispatch that `@worker-[i]` (or a fresh replacement) to fix it and re-verify before continuing.
- Verify `./swarm-state/render.lock` is removed if no renders are active, and shut down `@verifier` (`swarm{action:"kill", name:"verifier"}`) once Phase 4 verification passes.

### Mandatory Voiceover Wait Gate

Once all `N` videos pass Pre-VO verification:
1. Present a clean summary table to the user:
   | ID | Title | Story / Visual Profile | Status | Est. Duration | Checks Preview | Script |
   | --- | --- | --- | --- | --- | --- | --- |
2. Include or link each video's `./work/video-[i]/script.txt` so the user can generate/record the voiceovers.
3. **Stop and wait for the user to send the voiceover audio clips** (`.wav`, `.mp3`, `.m4a`, specifying or naming which clip corresponds to `video-1` .. `video-N`). Keep `@worker-1`..`@worker-N` parked until voiceover syncing completes; if the user explicitly opts out of voiceover sync, immediately post `[done] <summary>` and shut down all remaining subagents (`worker-1`..`worker-N` and `monitor` if active).

---

## Phase 5 — Voiceover Sync & Final Master Assembly (On User Audio Delivery)

When the user supplies the voiceover audio clip(s):
1. Map each supplied audio clip to its target `video-[i]` in `./swarm-state/manifest.json` (ask only if a mapping is ambiguous).
2. Post to each corresponding `@worker-[i]` (or spawn a fresh worker if previously killed) to run the voiceover-sync and mastering stages from [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md) inside `./work/video-[i]/`:
   - Run `sync_voiceover.mjs` against `./work/video-[i]/beat_sheet.json` and the supplied audio clip to produce `vo_synced.wav`, updated `beat_sheet.json` / `segments.js` (`window.ZONE_OVERLAYS`), and synced `word_timings.json`.
   - Run quick `--all-beats --check` + Stage 3 `--checks-in` linter check if timing ratios shifted sharply.
   - Acquire `./swarm-state/render.lock`, run full `60fps` `capture_threejs.mjs` → Stage 3 `render_stage3.mjs` (wrapped with `set -euo pipefail`, deleting any partial `remotion_comp.mp4` and retrying cleanly if Playwright hits a transient timeout) → Stage 4 `master_assemble.sh --sfx ./work/video-[i]/sfx_stem.wav`.
   - Export the final mastered file (`./work/video-[i]/master_short.mp4`) to `./output/video-[i].mp4` and release `./swarm-state/render.lock`.
   - **Publish Assets (required once mastering is done)**:
     - **Thumbnail**: Generate a unique, high-contrast thumbnail image for the Short at `./output/video-[i]-thumb.png` (captured from a peak hero frame or crafted via `image-generator`, never a recycled template across videos).
     - **Title & Description**: Write a ready-to-upload YouTube Shorts **Title** and **Description** (with curiosity-driven hook, core takeaway, and relevant hashtags) tailored to the final synced script at `./output/video-[i]-meta.md`.
3. Once synced workers finish, spawn (or message) `@verifier` to confirm every synced `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14.0 LUFS` audio, non-empty), verify `./output/video-[i]-thumb.png` and `./output/video-[i]-meta.md` exist and are non-empty, and re-dispatch any failed item before completing.
4. As soon as all deliverables pass verification, post `[done] <summary>` (if `@monitor` is active), **immediately shut down all remaining subagents** (`worker-1`..`worker-N`, `verifier`, and `monitor` if active via `swarm{action:"kill"}` — do not wait for user confirmation), and present the final summary table (including each video's **Title**, **Description**, thumbnail link, and MP4 path) to the user.
