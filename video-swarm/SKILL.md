---
name: video-swarm
description: Multi-agent /swarm orchestrator that wraps the wait-why-video skill to ideate, build, render, and verify N isolated 3D + 3Blue1Brown-style motion-graphics explainer Shorts in parallel, waits for user voiceover audio clips to sync and master final videos, and outputs a thumbnail, title, and description per finished Short. Use when creating multiple Shorts in batch via /video-swarm.
---

# Video Swarm Orchestrator

Orchestrate parallel creation of `N` distinct 3D + motion-graphics explainer Shorts using `/swarm` while delegating **all** scripting, 3D/SVG scene, SFX, Stage 3 motion-graphics, and mastering rules to [wait-why-video/SKILL.md](../wait-why-video/SKILL.md).

## Coordinator Rules

- Load and follow the built-in `swarm` skill for board coordination (`swarm`, `post_message`, `read_board`, `swarm_wait`).
- **Do not** write scripts, Three.js code, or run video renders yourself—delegate all technical work to `@ideator`, `@worker-1`..`@worker-N`, and `@verifier`.
- Always spawn workers with `workspace: "inherit"` so every agent shares `./swarm-state/`, `./output/`, and `.agents/skills/wait-why-video/`, while enforcing strict per-video directory isolation inside `./work/video-[i]/`.
- Never duplicate domain rules from [wait-why-video/SKILL.md](../wait-why-video/SKILL.md); instruct workers to read and follow it directly.
- **Automatic subagent shutdown**: Shut down finished subagents/workers immediately via `swarm{action:"kill", name:"..."}` whenever their phase or the overall job is done—never leave completed subagents running/waiting after verification or ask the user whether to shut them down.

---

## Step 0: Dynamic Count & Topic Parsing

Parse the user's request before launching the swarm:
1. **Target count `N`**: Extract the integer count of videos requested (default to `3` if unspecified).
2. **Theme / constraints**: Extract any topic focus, series theme, engine preference, or `--preview-video` opt-in (default is fast pre-VO `--all-beats --check` keyframes; only render pre-VO silent MP4s if `--preview-video` is explicitly requested).
3. **Initialize directories**: Ensure `./swarm-state/`, `./work/`, and `./output/` exist, and create `./swarm-state/notes.md` with a brief header (`# Swarm Shared Notes`) if missing.
4. **YouTube RSS & Local Folder Deduplication Sync**:
   - Check `.agents/skills/video-swarm/youtube_channel.json` (or any `@handle` / `UC...` Channel ID the user included in the prompt).
   - If a channel is configured (or provided in the prompt), run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (adding `--handle <@handle> --save` or `--channel-id <UC...> --save` on first setup) to populate `./swarm-state/youtube_history.json`. (Because this hits `youtube.com`, run that single sync command with network access if needed.)
   - If `youtube_channel.json` is empty and no channel was provided, ask the user once for their YouTube `@handle` or `UC...` Channel ID (or proceed without RSS sync if they prefer to skip).
   - Remember that YouTube RSS **only** lists publicly published uploads—private, unlisted, and scheduled videos must be caught by scanning local working folders (`./work/*/beat_sheet.json`, `./output/`, `./swarm-state/manifest.json`, and root topic folders).

Name the swarm via `swarm{action:"title", title:"video-swarm (<N> videos)"}` (and add `narrator` / `monitor` only if `swarm_narrator` / `swarm_monitor` appear in your skill list, per `/swarm`).

---

## Phase 1 — Centralized Ideation & Visual Diversity Matrix (`@ideator`)

Before spawning any build workers, spawn a single `@ideator` worker:
- **Assignment**:
  1. Read `.agents/skills/wait-why-video/SKILL.md`, `references/visual_spec.md`, and `references/stage_schemas.md` to follow its ideation, realistic PBR craft, layout archetype, and duration guidelines.
  2. **Exhaustive deduplication check**: Inspect ALL local working folders (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`, `./work/*/beat_sheet.json`, `./work/*/script.txt`, `./output/*-meta.md`), `./swarm-state/manifest.json`, and `./swarm-state/youtube_history.json` (both published RSS entries and private/scheduled local drafts) so no generated concept overlaps any existing topic, underlying mechanism, metaphor, or hook.
  3. Generate `N` completely distinct, non-overlapping **educational** video concepts matching the user's theme/constraints—each anchored in a **concrete, recognizable real-world example** (never abstract geometry floating in a void), avoiding formulaic/templated hooks, repeated visual tropes, or predetermined patterns across the batch.
  4. Plan a cohesive **3D Asset & Material Plan** (`asset_plan`), realistic **lighting mode** (`outdoor_daylight`, `outdoor_golden_hour`, `outdoor_overcast` by default for real-world scenes; `studio_dark` only for microscopic/subatomic/pure-software topics), **people & human scale** (`people_in_scene` using `createHumanFigure` or CC0 character models wherever human scale or everyday action reinforces the lesson), shot-scale progression, and unique `visual_profile` for every video so no two entries share the same `(backdrop_preset, signature_3d_motion)` or `(primary_archetype, signature_2d_primitive)` pair—selecting real-world CC0 PBR surfaces/HDRIs/models via `fetch_cc0_asset.mjs` where appropriate alongside custom beveled/sculpted assemblies and 3B1B motion primitives:
     ```json
     {
       "count": 3,
       "videos": [
         {
           "id": "video-1",
           "title": "Short descriptive title",
           "concept": "Distinct educational core hook, real-world mechanism, and angle",
           "real_world_example": "Pedestrians and a safety-vested engineer on a steel Warren truss bridge spanning a sunlit canyon river",
           "lighting_mode": "outdoor_daylight",
           "asset_plan": {
             "ground_stage": "cobblestone | grass | track_bed | asphalt | canyon_river | terrain | pedestal_plinth",
             "cc0_queries": ["cobblestone", "brushed_steel", "outdoor_hdri"],
             "hero_assemblies": ["Machined beveled truss span", "River pier & deck"],
             "people_in_scene": ["2 walking pedestrians (1.75m scale)", "1 engineer in hard hat & safety vest pointing at diagonal member"],
             "shot_progression": "Macro bevel close-up -> elevated 3/4 establishing -> orthogonal proof -> finale reveal",
             "3b1b_primitives": ["StrokeRibbon", "VectorArrow", "AngleArc", "Overlay2D"]
           },
           "visual_profile": {
             "backdrop_preset": "outdoor_sky | outdoor_golden_hour | outdoor_overcast | infinite_grid | polar_radar | dot_lattice | horizon_band | void_vignette",
             "primary_archetype": "hero_with_deck | split_compare | equation_focus | full_bleed_3d | bento_grid",
             "palette_accent": "#38BDF8 | #34D399 | #F59E0B | #A78BFA | #FB7185",
             "signature_2d_primitive": "line_chart | equation | bar_compare | truth_table | split_card",
             "signature_3d_motion": "polyline_morph | ribbon_draw | surface_fold | vector_field | lattice_wave"
           },
           "status": "pending",
           "outputPath": "./output/video-1.mp4"
         }
       ]
     }
     ```
  5. Write `./swarm-state/manifest.json` and post `@coordinator` with the `#seq` summary once written.

Wait for `@ideator` to finish and verify `./swarm-state/manifest.json` contains `N` valid entries with distinct concepts, `asset_plan`s, and `visual_profile` tuples before proceeding to Phase 2, then immediately shut down `@ideator` (`swarm{action:"kill", name:"ideator"}`).

---

## Phase 2 — Isolated Parallel Execution (`@worker-1` .. `@worker-N`)

Spawn `N` parallel workers (`worker-1` through `worker-N`, or `swarm{action:"add", name:"worker", tasks:[...], workspace:"inherit"}`), one per entry in `./swarm-state/manifest.json`.

Every worker's brief **must** enforce these rules:
1. **Strict workspace isolation**: Create and operate exclusively inside `./work/video-[i]/` (matching its `id`, e.g., `./work/video-1/`). Never read, write, copy, or delete inside any sibling `./work/video-[j]/`.
2. **Creative independence (no templates or deterministic reuse)**: Do not clone or reuse scene code, fixed RNG seeds, camera choreography, beat durations, or narration structures from existing workspace projects or sibling workers. Author each video's script, 3D visual metaphor, `zone_overlays[]`, motion, and SFX cues independently from its assigned `manifest.json` `concept`, `asset_plan`, and `visual_profile`.
3. **Delegate to `wait-why-video`**: Read `.agents/skills/wait-why-video/SKILL.md` and its `references/` first, then execute **Stage 1** and **Stage 2 + Stage 3 Preview** inside `./work/video-[i]/`:
   - **Stage 1**: Write `./work/video-[i]/beat_sheet.json` (honoring its `visual_profile` and `asset_plan` with varied camera shot scales across beats), then run `sync_voiceover.mjs --init-only --out-dir ./work/video-[i]` to generate `segments.js`, estimated `word_timings.json`, and `script.txt`.
   - **CC0 Asset Caching**: Run `fetch_cc0_asset.mjs search` / `fetch` to cache the `asset_plan`'s CC0 PBR textures, HDRIs, or `.glb` models into `.agents/skills/wait-why-video/assets/cc0_cache/` (atomic file locks make parallel worker access completely safe; fall back to `createProceduralPBRMaps` / `"procedural:*"` if offline).
   - **Stage 2 (Realistic Outdoor/Studio PBR + People + 3B1B Toolkit)**: Build `./work/video-[i]/index.html` dynamically driven by `segments.js` + `three_studio_kit.mjs` (imported via `/__skill_resources__/three_studio_kit.mjs` with `/__skill_assets__/` mounts—never external CDNs, never raw untextured primitives or sharp 90° extrusions, always using `loadPBRMaterial`, `createBeveledProfileMesh` / `loadCC0Model`, `createGroundStage` / `createInstancedScatter`, `createHumanFigure` for people & scale where planned, `createOutdoorEnvironment` (for real-world outdoor `lighting_mode`) or `createStudioEnvironment` (for `studio_dark`), `createStudioComposer`, spline `createBeatCameraRig`, and `OfflineAudioContext` `window.renderSfxWav()`). Ensure `THREE.LoadingManager` + `composer.ready` + `renderAtTime(0)` complete BEFORE setting `window.READY = true`.
   - **Fast Pre-VO Multi-Frame Preview & Linter Gate**:
     - Run `capture_threejs.mjs ./work/video-[i]/index.html --all-beats --check --sfx-out ./work/video-[i]/sfx_stem.wav`.
     - Run `render_stage3.mjs --checks-in ./work/video-[i]/checks --beats ./work/video-[i]/beat_sheet.json --words ./work/video-[i]/word_timings.json --check` to generate full composited Stage 3 beat frames in `./work/video-[i]/checks_stage3/` and pass the **Pixel-Occupancy, Contrast & Motion Linter**.
     - *(Only if `--preview-video` was requested by the user)*: Acquire `./swarm-state/render.lock`, render `base_3d.mp4` + `remotion_comp.mp4`, mux preview to `./output/video-[i].mp4`, and release `./swarm-state/render.lock`.
4. **Coordination & reporting**: Follow Phase 3 state/lock rules, then post `@coordinator` (referencing any `notes.md` additions) when `status` is `done` or `failed`.

---

## Phase 3 — Inter-Agent Coordination & Shared Memory (`./swarm-state/`)

All workers share `./swarm-state/` under these coordination protocols:

1. **Status Lifecycle in `manifest.json`**:
   - Each worker updates its own entry's `status` field through:
     `pending` -> `building` -> `rendering` -> `done` | `failed`
   - To prevent concurrent write collisions on `manifest.json`, workers must perform read-modify-write under a brief lock (`./swarm-state/manifest.lock`, e.g. `mkdir`-based spin lock with automatic cleanup) when updating their status entry.
2. **Shared Learnings Log (`./swarm-state/notes.md`)**:
   - Workers should read `./swarm-state/notes.md` before starting Stage 2 and again right before rendering.
   - If a worker discovers a Playwright/Chromium/FFmpeg flag fix, Stage 3 layout tip, CC0 asset ID tip, or Three.js shader/timing workaround, it appends a concise bullet (tagged with `[video-i]`) to `./swarm-state/notes.md` so sibling workers avoid hitting the same issue. Keep `notes.md` strictly technical—never share creative templates, scene skeletons, or boilerplate scripts.
3. **Render Resource Guard (`./swarm-state/render.lock`)**:
   - Stage 1 scripting, CC0 asset caching (`fetch_cc0_asset.mjs` handles its own atomic cache locks), Stage 2 authoring, and lightweight `--all-beats --check` snapshots run **in parallel** across all `N` workers.
   - **Before** launching full 60fps MP4 capture (`capture_threejs.mjs --out`), Stage 3 full MP4 rendering (`render_stage3.mjs --video`), or FFmpeg encoding (`master_assemble.sh`), a worker **must** acquire `./swarm-state/render.lock` (atomic `mkdir ./swarm-state/render.lock` retry loop; write PID/timestamp inside, check for stale locks if needed) and release it (`rm -rf ./swarm-state/render.lock` in `trap`/`finally`) immediately after finishing.

---

## Phase 4 — Pre-VO Visual Verification & Voiceover Wait Gate (`@verifier`)

Once all `N` workers finish (`done` or `failed`), spawn (or message) `@verifier`:
- **Pre-VO Verifier Checks**:
  1. Confirm `./work/video-[i]/beat_sheet.json`, `./work/video-[i]/script.txt`, `./work/video-[i]/word_timings.json`, and `./work/video-[i]/sfx_stem.wav` all exist and are non-empty for every `i = 1..N`.
  2. Confirm `./work/video-[i]/checks/checks_manifest.json` and `./work/video-[i]/checks_stage3/stage3_*.png` exist for every beat (openings, state peaks, midpoints, exits, and temporal motion delta pairs) and re-verify (or confirm logs show) the Stage 3 **Pixel-Occupancy, Contrast & Motion Linter** passed with zero failures.
  3. **Visual Quality Inspection**: Visually inspect opening, transition seam, peak state-change, and finale frames in `./work/video-[i]/checks_stage3/` per video to verify:
     - Clear **educational real-world grounding** (concrete real-world example, grounded PBR environment, and natural human scale/people via `createHumanFigure` or CC0 models when planned).
     - Realistic beveled/sculpted geometry and PBR texture fidelity (no raw untextured boxes/cylinders/spheres or sharp 90° extrusions).
     - Realistic outdoor sun/sky/IBL lighting & crisp shadows (`createOutdoorEnvironment` for real-world scenes) or studio IBL depth (`studio_dark`), plus crisp anti-aliasing (no square `dot_lattice` dots or blown-out bloom).
     - Clean `Overlay2D` callout anchoring on both left and right sides, readable Stage 3 cards/captions over bright outdoor skies, `>= 24px` caption clearance below `lower_deck`, and **zero UV stretching or clipped/floating props**.
  4. Confirm scripts, `asset_plan`, `zone_overlays`, and `visual_profile` outputs are distinct across the batch (not cloned scripts, layouts, or duplicate renders).
  5. *(Only if `--preview-video` was used)*: Also `ffprobe` `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`).
  6. Report pass/fail details per video back to `@coordinator`.
- If any video fails verification, re-dispatch that `@worker-[i]` (or a fresh replacement) to fix it and re-verify before continuing.
- Verify `./swarm-state/render.lock` is removed if no renders are active, and shut down `@verifier` (`swarm{action:"kill", name:"verifier"}`) once Phase 4 verification passes.

### Mandatory Voiceover Wait Gate

Once all `N` videos pass Pre-VO verification:
1. Present a clean summary table to the user:
   | ID | Title | Layout / Motion Profile | Status | Est. Duration | Checks Preview | Script |
   | --- | --- | --- | --- | --- | --- | --- |
2. Include or link each video's `./work/video-[i]/script.txt` so the user can generate/record the voiceovers.
3. **Stop and wait for the user to send the voiceover audio clips** (`.wav`, `.mp3`, `.m4a`, specifying or naming which clip corresponds to `video-1` .. `video-N`). Keep `@worker-1`..`@worker-N` parked until voiceover syncing completes; if the user explicitly opts out of voiceover sync, immediately post `[done] <summary>` and shut down all remaining subagents (`worker-1`..`worker-N` and `monitor` if active).

---

## Phase 5 — Voiceover Sync & Final Master Assembly (On User Audio Delivery)

When the user supplies the voiceover audio clip(s):
1. Map each supplied audio clip to its target `video-[i]` in `./swarm-state/manifest.json` (ask only if a mapping is ambiguous).
2. Post to each corresponding `@worker-[i]` (or spawn a fresh worker if previously killed) to run the voiceover-sync and mastering stages from [wait-why-video/SKILL.md](../wait-why-video/SKILL.md) inside `./work/video-[i]/`:
   - Run `sync_voiceover.mjs` against `./work/video-[i]/beat_sheet.json` and the supplied audio clip to produce `vo_synced.wav`, updated `beat_sheet.json` / `segments.js` (`window.ZONE_OVERLAYS`), and synced `word_timings.json`.
   - Run quick `--all-beats --check` + Stage 3 `--checks-in` linter check if timing ratios shifted sharply.
   - Acquire `./swarm-state/render.lock`, run full `60fps` `capture_threejs.mjs` → Stage 3 `render_stage3.mjs` → Stage 4 `master_assemble.sh --sfx ./work/video-[i]/sfx_stem.wav`.
   - Export the final mastered file (`./work/video-[i]/master_short.mp4`) to `./output/video-[i].mp4` and release `./swarm-state/render.lock`.
   - **Publish Assets (required once mastering is done)**:
     - **Thumbnail**: Generate a unique, high-contrast thumbnail image for the Short at `./output/video-[i]-thumb.png` (captured from a peak hero frame or crafted via `image-generator`, never a recycled template across videos).
     - **Title & Description**: Write a ready-to-upload YouTube Shorts **Title** and **Description** (with core takeaway and relevant hashtags) tailored to the final synced script at `./output/video-[i]-meta.md`.
3. Once synced workers finish, spawn (or message) `@verifier` to confirm every synced `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14.0 LUFS` audio, non-empty), verify `./output/video-[i]-thumb.png` and `./output/video-[i]-meta.md` exist and are non-empty, and re-dispatch any failed item before completing.
4. As soon as all deliverables pass verification, post `[done] <summary>` (if `@monitor` is active), **immediately shut down all remaining subagents** (`worker-1`..`worker-N`, `verifier`, and `monitor` if active via `swarm{action:"kill"}` — do not wait for user confirmation), and present the final summary table (including each video's **Title**, **Description**, thumbnail link, and MP4 path) to the user.
