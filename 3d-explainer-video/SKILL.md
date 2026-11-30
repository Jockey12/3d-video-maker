---
name: wait-why-video
description: End-to-end deterministic 3D + 3Blue1Brown-style educational motion graphics explainer Shorts workflow (1080x1920, 60fps, realistic outdoor/studio Three.js/Blender/Manim with real-world examples and people + single-source Stage 3 SVG/math overlays + FFmpeg). Use when planning, scripting, animating, rendering, or assembling a new explainer Short.
---

# 3D & Motion-Graphics Explainer Shorts Workflow

Follow this 4-stage pipeline in order whenever creating or updating a Short. Read [references/visual_spec.md](./references/visual_spec.md) and [references/stage_schemas.md](./references/stage_schemas.md) before generating assets.

## Mandatory Pre-Ideation Deduplication Gate (Before Stage 1)
Whenever ideating a new video (before choosing a topic or creating `<topic-slug>/`):
1. **Scan all local working & output folders** (YouTube RSS excludes private, unlisted, and scheduled drafts):
   - Check every workspace root topic folder (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`), `./work/*/beat_sheet.json` and `./work/*/script.txt`, `./swarm-state/manifest.json`, and `./output/` (`*-meta.md` / video titles).
2. **Sync & inspect the YouTube RSS feed** (if `.agents/skills/video-swarm/scripts/fetch_youtube_rss.py` and `youtube_channel.json` are configured, or `./swarm-state/youtube_history.json` exists):
   - Run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (with network access if sandboxed, falling back to `./swarm-state/youtube_history.json` if offline) and inspect every published `title`, `url`, and `description`.
3. **Reject any concept overlap**: Never propose or create a video that shares a core phenomenon, physical mechanism, hook, or metaphor with any published or local working-folder video—even under a different title or slug. Pick a completely fresh, non-overlapping concept before proceeding to Stage 1.

## Interactive Intake Protocol (Idea → 3D + Motion Graphics Preview → Voiceover → YouTube MP4)
When the user starts from a topic idea and supplies the voiceover separately:
1. **On Video Idea (Step 1 — Script + CC0 Assets + Three.js 3B1B Scene + Stage 3 Preview + Procedural SFX):**
   - Create `<topic-slug>/`, run **Stage 1** to write `<topic-slug>/beat_sheet.json` (with `layout_archetype`, `backdrop_preset`, shot-scale camera progression, and per-beat `zone_overlays[]`), then run `node .agents/skills/wait-why-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json --init-only --out-dir <topic-slug>` to validate continuity and generate `<topic-slug>/segments.js`, estimated `<topic-slug>/word_timings.json`, and `<topic-slug>/script.txt`.
   - **Plan & Cache CC0 PBR Assets** via [scripts/fetch_cc0_asset.mjs](./scripts/fetch_cc0_asset.mjs) (textures, HDRIs, and `.glb`/`.gltf` models cached under `.agents/skills/wait-why-video/assets/cc0_cache/` and mounted offline at `/__skill_assets__/cc0_cache/...`):
     ```bash
     node .agents/skills/wait-why-video/scripts/fetch_cc0_asset.mjs search --type texture --q "cobblestone"
     node .agents/skills/wait-why-video/scripts/fetch_cc0_asset.mjs fetch --source polyhaven --id <asset_id> --res 1k
     ```
   - Immediately run **Stage 2** to build `<topic-slug>/index.html` using `three` and [resources/three_studio_kit.mjs](./resources/three_studio_kit.mjs) (via offline mounts `/__skill_vendor__/three/`, `/__skill_resources__/three_studio_kit.mjs`, and `/__skill_assets__/`), driven dynamically by `window.BEATS` / `window.TOTAL_DURATION` from `segments.js` (never hardcode beat start/end seconds inside `index.html`), including a deterministic `OfflineAudioContext` procedural SFX graph (`window.renderSfxWav()`) locked to `window.BEATS` and `state_changes`.
   - Run **both** Stage 2 and Stage 3 multi-frame keyframe checks + the Pixel-Occupancy, Contrast & Motion Linter:
     ```bash
     node .agents/skills/wait-why-video/scripts/capture_threejs.mjs <topic-slug>/index.html --all-beats --check --sfx-out <topic-slug>/sfx_stem.wav
     node .agents/skills/wait-why-video/scripts/render_stage3.mjs --checks-in <topic-slug>/checks --beats <topic-slug>/beat_sheet.json --words <topic-slug>/word_timings.json --check
     ```
     Visually inspect opening, transition seam, peak state-change, and finale PNGs in `<topic-slug>/checks_stage3/` (to verify PBR surface fidelity, studio IBL depth, grounded props, clean `Overlay2D` anchoring, `zone_overlays[]`, caption clearance, and zero UV stretching or clipped/floating props) plus the `48 kHz` stereo WAV duration/levels. (Do not render a full `2400`-frame `60fps` MP4 until voiceover timing is locked, unless the user explicitly asks for a silent preview MP4.)
   - Present `<topic-slug>/script.txt` narration and visual/SFX check summary to the user, and **wait for their voiceover file** (`.wav`, `.mp3`, `.m4a`).
2. **On Voiceover Delivery (Step 2 — Full Sync, Render & Master MP4):**
   - Run `scripts/sync_voiceover.mjs` to trim outer silence (`vo_synced.wav`), snap `beat_sheet.json` and `segments.js` to real spoken pauses, and generate synced `word_timings.json` (including resolved `trigger_word` timestamps for `zone_overlays[]`).
   - Run a quick `--all-beats --check` + Stage 3 `--checks-in` linter check if timing ratios shifted sharply, then immediately run full `60fps` `capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav` → Stage 3 `render_stage3.mjs` → Stage 4 `master_assemble.sh --sfx <topic-slug>/sfx_stem.wav` without pausing.
   - Deliver `<topic-slug>/master_short.mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14 LUFS`, `+faststart`) ready for YouTube Shorts upload.

## Stage 1: Script, Layout Architecture & 3D Beat Sheet
- Write a 35–45s **educational** script (~155 WPM, 8–14 words per sentence) with a counterintuitive hook in the first 2.5 seconds, **always anchored in a concrete real-world example** that viewers immediately recognize (never abstract geometry floating in an empty void).
- Design full 9:16 vertical composition and cohesive **3D Asset & Material Plan** upfront in `<topic-slug>/beat_sheet.json` matching [references/stage_schemas.md](./references/stage_schemas.md):
  - Set `real_world_example`, `lighting_mode` (`outdoor_daylight` or `outdoor_golden_hour` by default for real-world scenes; `outdoor_overcast` for moody/rainy scenes; `studio_dark` only for microscopic/subatomic/pure-software topics), `layout_archetype` (`hero_with_deck`, `split_compare`, `equation_focus`, `full_bleed_3d`, or `bento_grid`), and `backdrop_preset` (`outdoor_sky`, `outdoor_golden_hour`, `outdoor_overcast`, `infinite_grid`, `polar_radar`, `dot_lattice`, `horizon_band`, `void_vignette`).
  - Plan **people & human scale** in the scene whenever real-world scale, ergonomics, safety, or everyday human interaction clarifies the concept (e.g., pedestrians walking across a truss bridge, an engineer in a hard hat, a cyclist, a commuter).
  - Vary camera shot scales across beats (macro texture close-ups, 3/4 establishing shots, orthogonal proof angles—avoid staying at static `z ~ 8.5` all video) using spline-friendly `motion` keywords (`push`, `pull`, `orbit`, `dolly`, `crane`, `arc`, `drift`, `impact_shake`).
  - Populate `beats[]` with `start_sec`, `end_sec`, `narration`, optional `tts_narration`, `on_screen_text`, `camera`, `scene_action`, `sfx_cue`, and `zone_overlays[]` (`thesis_header` floating by default, `equation`, `line_chart`, `bar_compare`, `metric_card` compact by default, `truth_table`, `split_card` anchored to beat-normalized `enter_u` or `trigger_word`).
- Keep `narration` clean spoken text (for word-level captions) and populate `tts_narration` with inline `<>` expression blocks for Google AI Studio speech generation using **only** the supported tag allowlist:
  - Breathing/Exhaling: `<breath>`, `<heavy breath>`, `<exhales>`, `<pant>`
  - Laughter: `<laugh>`, `<chuckle>`, `<giggle>`, `<snicker>`, `<cackle>`
  - Reactions/Sounds: `<gasp>`, `<cough>`, `<sneeze>`, `<throat-clearing>`, `<snort>`, `<sob>`, `<cry>`, `<whimper>`, `<groan>`, `<yawn>`, `<shout>`, `<shriek>`, `<scream>`, `<moan>`, `<growl>`, `<grunt>`, `<grr>`, `<hiss>`, `<tsk>`
  - Pauses: `<short pause>`, `<long pause>`
  - Whispering: `<whispers>`, `<whispering>`
  Never invent unsupported tags (e.g., `<emphatic>`, `<curious>`). `sync_voiceover.mjs --init-only` writes `<topic-slug>/script.txt`, `<topic-slug>/segments.js`, and estimated `<topic-slug>/word_timings.json` automatically.
- Enforce a distinct physical 3D state change or vector reveal every 2–4 seconds, and verify `beats[]` are contiguous from `0` to `total_duration_sec`.

### Voiceover Sync (Run as soon as the user supplies the voiceover file)
- Align `beat_sheet.json` and generate word-level timings from the real voiceover audio:
  ```bash
  node .agents/skills/wait-why-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json <voiceover_file> --out-dir <topic-slug>
  ```
- This produces `<topic-slug>/vo_synced.wav` (`48kHz` stereo, `80Hz` high-pass, outer silence trimmed), updates `beat_sheet.json` (`beats[]` + `state_changes` + `sfx_cue` + `zone_overlays` resolved timestamps), writes `<topic-slug>/segments.js` (`window.BEATS`, `window.ZONE_OVERLAYS`, `window.TOTAL_DURATION`), and outputs `<topic-slug>/word_timings.json`. (Pass `--whisper-json <path>` if ASR word timestamps are available.)

## Stage 2: Deterministic 3D + PBR Craft + 3B1B Motion Scene Generation
Choose the engine requested (default to `"threejs"` unless Blender Geometry Nodes or preflight-verified Manim is requested):
- **Three.js + `three_studio_kit.mjs` path (Default):**
  - Generate a single-file `<topic-slug>/index.html` loading `<topic-slug>/segments.js` and importing `"three"`, `"three/addons/"`, and `"studio-kit"` via offline importmap (`/__skill_vendor__/three/build/three.module.js`, `/__skill_vendor__/three/examples/jsm/`, and `/__skill_resources__/three_studio_kit.mjs`, mounted automatically with `/__skill_assets__/` by `capture_threejs.mjs` with zero external CDN URLs).
  - **Realistic Modeling & Surface Craft (Zero Raw Untextured Primitives):**
    - Never leave bare `BoxGeometry`/`CylinderGeometry`/`SphereGeometry` or un-beveled `90°` extrusions as hero props or environments. Craft multi-part assemblies with `createBeveledProfileMesh` (chamfers, hub collars, recessed grooves, hex fasteners) or load CC0 `.glb`/`.gltf` models with `loadCC0Model`.
    - Texture every major surface with `loadPBRMaterial` (cached CC0 maps under `/__skill_assets__/cc0_cache/...` or `<topic-slug>/assets/...`, with `"procedural:*"` / `createProceduralPBRMaps` offline fallback, `anisotropy = 8`, `ensureUv2`, and `triplanar: true` for seamless extrusions).
    - When explaining real-world physics, engineering, architecture, or nature, build a grounded micro-environment (`createGroundStage` + `createInstancedScatter`) using real PBR textures (`cobblestone`, `grass`, `asphalt`, `wood`, `stone`, `metal`) blended seamlessly with high-contrast 3B1B vector/math overlays.
    - **People & Human Scale (`createHumanFigure`):** Include articulated people (`createHumanFigure({ height, pose, walkPhase, clothingColor, hat, safetyVest })` or CC0 character `.glb` models via `loadCC0Model`) in real-world scenes where human scale or everyday action reinforces the educational example, animating `setPose(pose, phase)` deterministically inside `renderAtTime(t)`.
  - **Realistic Outdoor & Studio Lighting, IBL & Anti-Aliased Post:**
    - For real-world outdoor scenes (`lighting_mode: "outdoor_daylight" | "outdoor_golden_hour" | "outdoor_overcast"`), initialize `createOutdoorEnvironment(renderer, scene, { preset: "daylight" | "golden_hour" | "overcast", hdrUrl })` (atmospheric sky dome, sun `DirectionalLight` with `2048px` `PCFShadowMap`, sky/earth `HemisphereLight`, bounce fill, `THREE.FogExp2`, and `PMREMGenerator` sky IBL) and keep `createStudioComposer(..., { bloomStrength: 0.14 })` subtle so sunlit skies stay crisp.
    - For microscopic/abstract studio scenes (`lighting_mode: "studio_dark"`), initialize `createStudioEnvironment(renderer, scene, { hdrUrl })` + `createStudioBackdrop(preset, palette)` and `createStudioComposer(renderer, scene, camera)` (`HalfFloatType`, `samples: 0`, bloom `threshold >= 0.85` / `strength <= 0.40`, `SMAAPass` or `FXAA` + `OutputPass`).
  - **3B1B Motion & Camera Primitives:**
    - Use `StrokeRibbon` (miter-clamped joins, dashed flow, width taper), coherent 3D machined `VectorArrow`, `staggeredProgress`, `underdampedSpring`, `AngleArc`, `DimensionBrace`, `AreaRibbon`, `morphPolylines`, `morphGeometryAttributes`, `CoordPlane2D`, `ManimEase`, spline `createBeatCameraRig(window.BEATS, camera)`, and pure-SVG `Overlay2D` (`leaderCallout()` + soft radial `spotlight()`).
  - **Loading Gate:** Set `window.READY = false;`, wait for `THREE.LoadingManager`, async PBR/model/HDRI promises, and `composer.ready`, call `window.renderAtTime(0)`, and set `window.READY = true`. Never use `requestAnimationFrame` or `THREE.Clock`.
- **Blender path:** Only if `blender` is on PATH and Geometry Nodes are requested; generate a `bpy` script targeting `1080x1920 @ 60fps` reading `beat_sheet.json`, reusing `GN_NodeGrid`, `GN_PacketStream`, and `GN_GlowWire`, and saving `//scene_built.blend`.
- **Optional Manim `ThreeDScene` path (Preflight-Gated):** Only select `"manim"` or `"hybrid"` if preflight verifies `manim` (plus `latex` and `dvisvgm` for `MathTex`) is installed on PATH. Drive all `self.play` / `self.wait` durations dynamically from `beat_sheet.json` (`beat.end_sec - beat.start_sec`) at `1080x1920 @ 60fps` (`manim -r 1080,1920 --fps 60`).
- **Visual & SFX check (Pre-VO):** Capture multi-frame beat openings, state peaks, midpoints, exits, and `0.25s` delta pairs (`checks_manifest.json`) + `sfx_stem.wav`:
  ```bash
  node .agents/skills/wait-why-video/scripts/capture_threejs.mjs <topic-slug>/index.html --all-beats --check --sfx-out <topic-slug>/sfx_stem.wav
  ```
- **Full 60fps Capture (Post-VO):**
  ```bash
  node .agents/skills/wait-why-video/scripts/capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav
  ```

## Stage 3: Single-Source Motion Graphics, Math & Kinetic Captions
- Composite Stage 3 overlays (floating/compact/glass zone cards, smooth cubic Bezier SVG charts with gradient area fills & live tracer readouts, `renderMathMarkup` equations with spring-glow `\hl{id}{expr}` sweeps, `4px` progress bar, and kinetic captions at `y = 1420px` or `960px` `split_seam` with `>= 24px` clearance below `lower_deck`) using [resources/stage3_renderer.mjs](./resources/stage3_renderer.mjs) via [scripts/render_stage3.mjs](./scripts/render_stage3.mjs):
  - **Pre-VO `--check` + Pixel-Occupancy, Contrast & Motion Linter:**
    ```bash
    node .agents/skills/wait-why-video/scripts/render_stage3.mjs \
      --checks-in <topic-slug>/checks \
      --beats <topic-slug>/beat_sheet.json \
      --words <topic-slug>/word_timings.json \
      --check
    ```
  - **Post-VO Full Video Composite:**
    ```bash
    node .agents/skills/wait-why-video/scripts/render_stage3.mjs \
      --video <topic-slug>/base_3d.mp4 \
      --beats <topic-slug>/beat_sheet.json \
      --words <topic-slug>/word_timings.json \
      --out <topic-slug>/remotion_comp.mp4
    ```
- Inspect opening, transition seam, peak state-change, and finale frames in `checks_stage3/stage3_*.png` and ensure the linter passes all per-frame, contrast, clearance, and temporal motion delta gates.

## Stage 4: Render & Audio Master Assembly
- Execute [scripts/master_assemble.sh](./scripts/master_assemble.sh) to produce a `60fps` `yuv420p` master with `-14 LUFS` normalized audio ready for DaVinci Resolve or upload:
  ```bash
  bash .agents/skills/wait-why-video/scripts/master_assemble.sh \
    --video <topic-slug>/remotion_comp.mp4 \
    --vo <topic-slug>/vo_synced.wav \
    --sfx <topic-slug>/sfx_stem.wav \
    --out <topic-slug>/master_short.mp4
  ```
  (Adjust `--sfx-db -18` or add `--prores` if custom SFX gain or a DaVinci ProRes master is requested.)
- Confirm the final `ffprobe` summary printed by `master_assemble.sh` reports `1080x1920`, `60/1` fps, `yuv420p`, and `-14.0 LUFS`.
