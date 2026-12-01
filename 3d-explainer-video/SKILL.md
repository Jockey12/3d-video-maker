---
name: 3d-explainer-video
description: End-to-end non-deterministic creative + frame-accurate 3D & 3Blue1Brown-style educational motion graphics explainer Shorts workflow (1080x1920, 60fps, realistic outdoor/studio Three.js/Blender/Manim with real-world examples and people + single-source Stage 3 SVG/math overlays + procedural SFX + FFmpeg). Use when ideating, scripting, animating, rendering, or assembling a new explainer Short.
---

# 3D & Motion-Graphics Explainer Shorts Workflow

Follow this 4-stage pipeline in order whenever creating or updating a Short. Read [references/visual_spec.md](./references/visual_spec.md) and [references/stage_schemas.md](./references/stage_schemas.md) before generating assets.

> **Core Creative Principle — Non-Deterministic Ideation, Frame-Accurate Rendering:**
> Every video you create must feel **genuinely original**—fresh topic or angle, fresh storytelling structure, fresh real-world setting, bespoke lighting & color story, fresh camera grammar, and topic-matched sound design. Never recycle templates, hooks, palettes, beat rhythms, or scene layouts from previous videos. Only the **frame renderer** (`renderAtTime(t)`) is seekable/frame-accurate (`t = frame / 60`) so Playwright + FFmpeg can capture crisp, jitter-free `60fps` frames.
>
> **Core Accuracy Principle — Never Get Facts Wrong (Always Double-Check):**
> Educational credibility is non-negotiable. Never guess, fabricate, or rely on unverified memory for scientific mechanisms, historical dates/events, statistics, units, equations, or real-world benchmarks. Always double-check every claim, number, formula, and 3D physical depiction before finalizing Stage 1 and again before rendering.

## Token-Efficient Architecture: 1 Main Agent + 1 Disposable Visual Critic Subagent

To maximize video quality while minimizing token and usage-limit burn:
- **1 Main Agent (End-to-End Creator):** Keep Creative Divergence, Stage 1 (`beat_sheet.json` + `script.txt`), CC0 asset fetching, Stage 2 (`index.html` + procedural SFX), and Stage 3/4 CLI runs inside **one** continuous agent so creative intent never fractures across handoffs and no extra agent reloads skill docs.
- **Keep Images Out of the Main Coding Context:** Never load `checks/*.png` or `checks_stage3/*.png` directly into the Main Agent's conversation history—multimodal screenshots accumulate across every subsequent edit turn and cause quadratic token bloat.
- **1 Disposable Visual Critic Subagent (4-Frame Audit Only):** Only *after* the automated Stage 3 Pixel-Occupancy, Contrast & Motion Linter passes, spawn a single short-lived `visual-critic` subagent with a minimal, self-contained brief (no `index.html`, no full `SKILL.md` or `visual_spec.md`) and **exactly 4 high-signal PNGs** from `<topic-slug>/checks_stage3/`. The Critic returns either `PASS` or a concise fix list (max 5 bullets), then is shut down immediately. *(If subagent spawning is unavailable in the current environment, fall back to inspecting only those same 4 PNGs directly.)*

---

## Creative Divergence & Deduplication Gate (Before Stage 1)

Run this gate every time you start a new video—whether the user asks for a surprise idea, gives a broad theme, or specifies an exact topic:

1. **Exhaustive Local, Channel & Creative-History Scan:**
   - Scan all local topic folders (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`), `./work/*/beat_sheet.json`, `./work/*/script.txt`, `./swarm-state/manifest.json`, and `./output/` (`*-meta.md`).
   - If `.agents/skills/video-swarm/scripts/fetch_youtube_rss.py` and `youtube_channel.json` are configured (or `./swarm-state/youtube_history.json` exists), run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (falling back to `./swarm-state/youtube_history.json` if offline) and inspect every published `title`, `url`, and `description`.
   - Read `./creative_history.json` (or `./swarm-state/creative_history.json`, creating it if missing) to see previously used **topics, mechanisms, story archetypes, hook styles, lighting moods, color stories, signature 3D motions, and SFX palettes**.
2. **Non-Deterministic Multi-Concept Brainstorm (Minimum 5 Candidates):**
   - **When ideating a topic (no fixed topic given):** Brainstorm **at least 5 genuinely different concepts** spanning orthogonal domains (everyday engineering, optics/acoustics, biomechanics/nature, civil architecture, algorithms/computing, earth/atmosphere/space, materials science, probability/geometry paradoxes). Reject any candidate that shares a core mechanism, metaphor, or hook with any published, local, or logged video—even under a different title. Pick the single most **visually unforgettable, tactile, and counterintuitive** concept rather than the first "safe" textbook idea.
   - **When the user supplies a specific topic:** Still brainstorm **3+ distinct creative angles & real-world settings** for that topic (different physical scenarios, scales, or visual proofs) and pick the most vivid, non-obvious framing.
3. **Mandatory Creative Rotation (Never Repeat the Last Video's Formula):**
   - **Storytelling Archetype** (rotate across runs):
     1. *The Broken Intuition* — open with a believable wrong assumption, let it visibly fail in 3D, then reveal why.
     2. *The Live Stress Test* — push a real-world structure or object to its breaking point, freeze/X-ray mid-failure to expose the physics.
     3. *The Scale Dive* — start at human/city scale, plunge continuously into millimeter/microscopic mechanics, then pull back to the macro payoff.
     4. *The Side-by-Side Showdown* — pit a naive design against an engineered design under identical live forces.
     5. *The Everyday X-Ray* — take a mundane object viewers touch daily and peel away its casing mid-motion to reveal the hidden geometry.
     6. *The Historical Blunder / Edge Case* — open on a startling real-world anomaly or failure, then reconstruct the exact geometric cause.
     7. *The Visual Proof* — build a pure geometric/physical intuition step-by-step until the "aha!" clicks effortlessly.
   - **Hook Style** (ban cliché openings like *"Have you ever wondered..."*, *"Most people think..."*, *"Did you know..."*): Open *in media res* on a visual paradox, a concrete impossible-sounding number, a split-second physical failure, or a bold falsifiable claim.
   - **Bespoke Lighting & Color Story**: Choose a lighting mood (`outdoor_daylight`, `outdoor_golden_hour`, `outdoor_overcast`, or `studio_dark` strictly for microscopic/subatomic/pure-software topics) and a **subject-matched color palette** (e.g., golden-hour terracotta + steel blue, overcast slate + safety orange, alpine daylight + emerald, workshop tungsten + brass/amber, twilight indigo + coral)—do not default every video to the same `#38BDF8` cyan accent.
   - **Unique Rhythm & Seed**: Vary beat count (`4–8` beats depending on narrative tension) and generate a fresh, unique integer `rng_seed` derived from the topic + current timestamp (never hardcode `42` or `1337`).
4. **Update Creative History:** Once Stage 1 `beat_sheet.json` is finalized, append a compact entry to `./creative_history.json` (`slug`, `title`, `domain`, `story_archetype`, `hook_style`, `lighting_mode`, `color_story`, `signature_3d_motion`, `sfx_palette`, `created_at`) so every future run actively diverges.

---

## Interactive Intake Protocol (Idea → 3D + Motion Graphics Preview → Voiceover → YouTube MP4)

When the user starts from a topic idea (or asks for a fresh video) and supplies the voiceover separately:
1. **On Video Idea (Step 1 — Creative Blueprint + CC0 Assets + Three.js 3B1B Scene + Stage 3 Preview + Procedural SFX):**
   - Run the **Creative Divergence & Deduplication Gate**, create `<topic-slug>/`, and execute **Stage 1** to write `<topic-slug>/beat_sheet.json` (including `story_archetype`, `hook_style`, `real_world_example`, `lighting_mode`, `color_story`, `sfx_palette`, `rng_seed`, `layout_archetype`, `backdrop_preset`, shot-scale camera progression, and per-beat `zone_overlays[]`).
   - Run:
     ```bash
     export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
     node .agents/skills/3d-explainer-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json --init-only --out-dir <topic-slug>
     ```
     to validate continuity and generate `<topic-slug>/segments.js`, estimated `<topic-slug>/word_timings.json`, and `<topic-slug>/script.txt`.
   - **Plan & Cache CC0 PBR Assets** via [scripts/fetch_cc0_asset.mjs](./scripts/fetch_cc0_asset.mjs) (textures, HDRIs, and `.glb`/`.gltf` models cached under `.agents/skills/3d-explainer-video/assets/cc0_cache/` and mounted offline at `/__skill_assets__/cc0_cache/...`):
     ```bash
     node .agents/skills/3d-explainer-video/scripts/fetch_cc0_asset.mjs search --type texture --q "cobblestone"
     node .agents/skills/3d-explainer-video/scripts/fetch_cc0_asset.mjs fetch --source polyhaven --id <asset_id> --res 1k
     ```
   - Immediately run **Stage 2** to build `<topic-slug>/index.html` using `three` and [resources/three_studio_kit.mjs](./resources/three_studio_kit.mjs) (via offline mounts `/__skill_vendor__/three/`, `/__skill_resources__/three_studio_kit.mjs`, and `/__skill_assets__/`), driven dynamically by `window.BEATS` / `window.TOTAL_DURATION` from `segments.js` (never hardcode beat start/end seconds inside `index.html`), including a seekable `OfflineAudioContext` procedural SFX graph (`window.renderSfxWav()`) tailored to the video's `sfx_palette`.
   - Run **both** Stage 2 and Stage 3 multi-frame keyframe checks + the Pixel-Occupancy, Contrast & Motion Linter:
     ```bash
     node .agents/skills/3d-explainer-video/scripts/capture_threejs.mjs <topic-slug>/index.html --all-beats --check --sfx-out <topic-slug>/sfx_stem.wav
     node .agents/skills/3d-explainer-video/scripts/render_stage3.mjs --checks-in <topic-slug>/checks --beats <topic-slug>/beat_sheet.json --words <topic-slug>/word_timings.json --check
     ```
   - Run the **Visual Critic Subagent Gate** (below) on **exactly 4 high-signal PNGs** from `<topic-slug>/checks_stage3/` (without loading PNGs into the Main Agent's context), apply any returned fixes in one pass, and re-run the automated `--check` linter before presenting. (Do not render a full `2400`-frame `60fps` MP4 until voiceover timing is locked, unless the user explicitly asks for a silent preview MP4.)
   - Present `<topic-slug>/script.txt` narration and a brief visual/SFX check summary to the user, and **wait for their voiceover file** (`.wav`, `.mp3`, `.m4a`).
2. **On Voiceover Delivery (Step 2 — Full Sync, Render & Master MP4):**
   - Run `scripts/sync_voiceover.mjs` to trim outer silence (`vo_synced.wav`), snap `beat_sheet.json` and `segments.js` to real spoken pauses, and generate synced `word_timings.json` (including resolved `trigger_word` timestamps for `zone_overlays[]`).
   - Run a quick `--all-beats --check` + Stage 3 `--checks-in` linter check if timing ratios shifted sharply, then immediately run full `60fps` `capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav` → Stage 3 `render_stage3.mjs` (deleting partial `remotion_comp.mp4` and retrying cleanly if Playwright hits a transient screenshot timeout) → Stage 4 `master_assemble.sh --sfx <topic-slug>/sfx_stem.wav` without pausing.
   - Deliver `<topic-slug>/master_short.mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14 LUFS`, `+faststart`) ready for YouTube Shorts upload.

---

## Stage 1: High-Retention Script, Creative Direction & 3D Beat Sheet

### Factual Accuracy & Double-Check Gate (Mandatory Before Locking Script or Rendering)
- **Verify Every Claim First:** Before finalizing `beat_sheet.json` and `script.txt`, explicitly double-check every scientific/engineering mechanism, cause-and-effect explanation, number, unit conversion, real-world comparison, equation, and historical fact against authoritative sources (and run a quick calculation/script check for math, physics, or ratios).
- **Zero Popular Myths or Sloppy Shortcuts:** Never repeat debunked textbook myths, urban legends, or "sounds cool" hand-wavy explanations. Simplifications for a 40-second Short must remain scientifically accurate and never contradict the real underlying mechanism.
- **3D & Overlay Consistency Check:** Double-check that every 3D motion, force vector, direction of rotation/flow, scale ratio, chart curve, label, and equation in Stages 2 and 3 matches the verified facts—not just the spoken narration.
- **Second-Pass Audit Before Render:** Re-verify every stat, formula, on-screen label, and spoken claim in `script.txt`, `beat_sheet.json`, and Stage 3 overlays before running `--check` or final renders. If a specific figure or claim cannot be verified, replace or omit it rather than guessing.

### Scriptwriting & Educational Craft
- **35–45s (~90–116 words at ~155 WPM)** with crisp, conversational spoken rhythm (6–13 words per sentence, natural contractions, varied short-short-long cadence—write for the ear, never like a Wikipedia paragraph).
- **Frame-0 Scroll-Stopper (`0.0–2.5s`):** Start *immediately* in visual motion at `t = 0.0s` (never fade in from black). Pair a provocative visual anomaly or live physical contrast with a razor-sharp opening line that creates an immediate curiosity gap.
- **Intuition Before Jargon:** Introduce at most 1–2 technical terms per Short, and always *after* the viewer has already seen the physical mechanism happen in 3D. Anchor abstract scales or forces in human-relatable benchmarks (e.g., weight in cars, width in human hairs, time in heartbeats).
- **Show-Don't-Tell Synchronization:** Every spoken clause must map to a simultaneous physical 3D event, cutaway, vector reveal, or chart update. Never let the narrator talk over a static or decorative prop.
- **Payoff & Seamless Loop Ending:** Close with a memorable final insight or visual resolution that cleanly echoes or loops back into Beat 0.
- **Clean Narration + Valid TTS Expression Tags:** Keep `narration` clean spoken text (for word-level captions) and populate `tts_narration` with inline `<>` expression blocks for Google AI Studio speech generation using **only** the supported tag allowlist:
  - Breathing/Exhaling: `<breath>`, `<heavy breath>`, `<exhales>`, `<pant>`
  - Laughter: `<laugh>`, `<chuckle>`, `<giggle>`, `<snicker>`, `<cackle>`
  - Reactions/Sounds: `<gasp>`, `<cough>`, `<sneeze>`, `<throat-clearing>`, `<snort>`, `<sob>`, `<cry>`, `<whimper>`, `<groan>`, `<yawn>`, `<shout>`, `<shriek>`, `<scream>`, `<moan>`, `<growl>`, `<grunt>`, `<grr>`, `<hiss>`, `<tsk>`
  - Pauses: `<short pause>`, `<long pause>`
  - Whispering: `<whispers>`, `<whispering>`
  Never invent unsupported tags (e.g., `<emphatic>`, `<curious>`). Use `<short pause>` sparingly right before key reveals for natural comedic or dramatic timing.

### Layout, Cinematography & Beat Sheet Design (`beat_sheet.json`)
- Anchor every Short in a **concrete, recognizable real-world example** (`real_world_example`)—never abstract geometry floating in an empty void.
- Populate `<topic-slug>/beat_sheet.json` matching [references/stage_schemas.md](./references/stage_schemas.md):
  - Set `story_archetype`, `hook_style`, `real_world_example`, `lighting_mode` (`outdoor_daylight` or `outdoor_golden_hour` by default for real-world scenes; `outdoor_overcast` for moody/coastal/rainy scenes; `studio_dark` only for microscopic/subatomic/pure-software topics), `color_story`, `sfx_palette`, `rng_seed`, `layout_archetype` (`hero_with_deck`, `split_compare`, `equation_focus`, `full_bleed_3d`, or `bento_grid`), and `backdrop_preset`.
  - Plan **people & human scale** whenever human scale, ergonomics, safety, or everyday interaction clarifies the concept (e.g., pedestrians on a bridge, an engineer in a hard hat, a cyclist, a commuter).
  - Design **motivated shot-scale progression** across beats (e.g., macro texture/detail close-up → 3/4 establishing shot with human scale → cutaway/X-ray medium → orthogonal proof angle → dramatic pull-back or low-angle payoff; never park the camera at static `z ~ 8.5` all video) using spline-friendly `motion` keywords (`push`, `pull`, `orbit`, `dolly`, `crane`, `arc`, `drift`, `impact_shake`).
  - Populate `beats[]` (`4–8` contiguous beats from `0` to `total_duration_sec`) with `start_sec`, `end_sec`, `narration`, optional `tts_narration`, `on_screen_text`, `camera`, `scene_action` (with a distinct physical 3D state change or vector reveal every `2.0–4.0s`), `sfx_cue`, and `zone_overlays[]`.

### Voiceover Sync (Run as soon as the user supplies the voiceover file)
```bash
node .agents/skills/3d-explainer-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json <voiceover_file> --out-dir <topic-slug>
```
Produces `<topic-slug>/vo_synced.wav` (`48kHz` stereo, `80Hz` high-pass, outer silence trimmed), updates `beat_sheet.json` (`beats[]` + `state_changes` + `sfx_cue` + `zone_overlays` resolved timestamps), writes `<topic-slug>/segments.js` (`window.BEATS`, `window.ZONE_OVERLAYS`, `window.TOTAL_DURATION`), and outputs `<topic-slug>/word_timings.json`. (Pass `--whisper-json <path>` if ASR word timestamps are available.)

---

## Stage 2: Frame-Accurate 3D Craft, PBR Environments, Animation & Procedural SFX

Choose the engine requested (default to `"threejs"` unless Blender Geometry Nodes or preflight-verified Manim is requested):

- **Three.js + `three_studio_kit.mjs` path (Default):**
  - Generate a single-file `<topic-slug>/index.html` loading `<topic-slug>/segments.js` and importing `"three"`, `"three/addons/"`, and `"studio-kit"` via offline importmap (`/__skill_vendor__/three/build/three.module.js`, `/__skill_vendor__/three/examples/jsm/`, and `/__skill_resources__/three_studio_kit.mjs`, mounted automatically with `/__skill_assets__/` by `capture_threejs.mjs` with zero external CDN URLs).
  - **3-Layer Spatial Depth & Silhouette Staging:**
    - Compose every hero shot with **3 depth layers**: subtle foreground framing/parallax cue + hero assembly occupying 35–55% of the active 3D safe zone with crisp silhouette separation + grounded environmental midground/horizon (`createGroundStage` + `createInstancedScatter` + atmospheric fog/sky).
    - **Zero Raw Untextured Primitives:** Never leave bare `BoxGeometry`/`CylinderGeometry`/`SphereGeometry` or un-beveled `90°` extrusions as hero props. Build multi-part assemblies with `createBeveledProfileMesh` (chamfers, hub collars, recessed grooves, hex fasteners, mounting brackets) or load CC0 `.glb`/`.gltf` models with `loadCC0Model`.
    - **Full PBR Surface Craft:** Texture every major surface with `loadPBRMaterial` (cached CC0 maps under `/__skill_assets__/cc0_cache/...` or `<topic-slug>/assets/...`, with `"procedural:*"` / `createProceduralPBRMaps` offline fallback, `anisotropy = 8`, `ensureUv2`, and `triplanar: true` for seamless extrusions). Ensure every grounded prop rests cleanly on its surface with contact shadows (never floating or clipping).
    - **People & Human Scale (`createHumanFigure`):** Include articulated people (`createHumanFigure({ height, pose, walkPhase, clothingColor, hat, safetyVest })` or CC0 character `.glb` models via `loadCC0Model`) where human scale or everyday action reinforces the lesson, animating `setPose(pose, phase)` smoothly inside `renderAtTime(t)`.
  - **Animation Craft (12 Principles Adapted for 3D Explainers):**
    - Give major mechanical snaps/reveals brief **anticipation** and **overshoot + settle** (`underdampedSpring`).
    - Maintain **living secondary motion** throughout the scene (drifting clouds, gentle wind sway, vibrating cables, particle trails, subtle human weight shift/walking, micro camera breathing) so no frame ever feels frozen.
    - Keep `renderAtTime(t)` pure and seekable (`t` in `[0, window.TOTAL_DURATION]`, using `mulberry32(RNG_SEED)` with the video's unique `rng_seed` from `beat_sheet.json`; never `requestAnimationFrame`, `Date.now()`, `performance.now()`, or `THREE.Clock`).
  - **Realistic Outdoor & Studio Lighting, IBL & Headless WebGL Guardrails:**
    - For real-world outdoor scenes (`lighting_mode: "outdoor_daylight" | "outdoor_golden_hour" | "outdoor_overcast"`), initialize `createOutdoorEnvironment(renderer, scene, { preset, hdrUrl })` with `THREE.PCFShadowMap` (`PCFSoftShadowMap` is deprecated in modern Three.js) and subtle bloom (`bloomStrength: 0.12–0.16`) so sunlit skies stay crisp.
    - For microscopic/abstract studio scenes (`lighting_mode: "studio_dark"`), initialize `createStudioEnvironment(renderer, scene, { hdrUrl })` + `createStudioBackdrop(preset, palette)` and `createStudioComposer(renderer, scene, camera)` (`HalfFloatType`, **`samples: 0`**—MSAA FBOs render blank under headless Chromium ANGLE, bloom `threshold >= 0.85` / `strength <= 0.40`, `SMAAPass` or `FXAA` + `OutputPass`).
    - When writing custom `ShaderMaterial` backdrops or surfaces under `EffectComposer` + `OutputPass`, pass hex colors via `new THREE.Color(0x...)` uniforms rather than hardcoded GLSL sRGB floats so `OutputPass` does not gamma-lift dark tones.
  - **3B1B Motion & Camera Primitives:**
    - Use `StrokeRibbon`, machined `VectorArrow`, `staggeredProgress`, `underdampedSpring`, `AngleArc`, `DimensionBrace`, `AreaRibbon`, `morphPolylines`, `morphGeometryAttributes`, `CoordPlane2D`, `ManimEase`, spline `createBeatCameraRig(window.BEATS, camera)`, and pure-SVG `Overlay2D` (`leaderCallout()` + soft radial `spotlight()`).
  - **Topic-Matched Procedural SFX (`window.renderSfxWav()`):**
    - Craft a bespoke `OfflineAudioContext` (`48 kHz` stereo, `-1.0 dBFS` peak-normalized) soundscape matched to the video's `sfx_palette` and synced to `window.BEATS` and `state_changes` (e.g., metallic clanks/creaks/ratchets for structures; filtered sweeps/harmonic nulls for waves & optics; subtle wind/fluid beds for nature; soft glass marimba ticks & warm chord swells for math proofs). Always carve out `2–5 kHz` so the voiceover remains crystal clear.
  - **Loading Gate:** Set `window.READY = false;`, wait for `THREE.LoadingManager`, async PBR/model/HDRI promises, and `composer.ready`, call `window.renderAtTime(0)`, and set `window.READY = true`.

- **Blender path:** Only if `blender` is on PATH and Geometry Nodes are requested; generate a `bpy` script targeting `1080x1920 @ 60fps` reading `beat_sheet.json`, reusing `GN_NodeGrid`, `GN_PacketStream`, and `GN_GlowWire`, and saving `//scene_built.blend`.
- **Optional Manim `ThreeDScene` path (Preflight-Gated):** Only select `"manim"` or `"hybrid"` if preflight verifies `manim` (plus `latex` and `dvisvgm` for `MathTex`) is installed on PATH. Drive all `self.play` / `self.wait` durations dynamically from `beat_sheet.json` at `1080x1920 @ 60fps` (`manim -r 1080,1920 --fps 60`).
- **Visual & SFX check (Pre-VO):**
  ```bash
  node .agents/skills/3d-explainer-video/scripts/capture_threejs.mjs <topic-slug>/index.html --all-beats --check --sfx-out <topic-slug>/sfx_stem.wav
  ```
- **Full 60fps Capture (Post-VO):**
  ```bash
  node .agents/skills/3d-explainer-video/scripts/capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav
  ```

---

## Stage 3: Single-Source Motion Graphics, Math & Kinetic Captions

Composite Stage 3 overlays (floating/compact/glass zone cards styled to match the video's `color_story`, smooth cubic Bezier SVG charts with gradient area fills & live tracer readouts, `renderMathMarkup` equations with spring-glow `\hl{id}{expr}` sweeps, `4px` progress bar, and kinetic captions at `y = 1420px` or `960px` `split_seam` with `>= 24px` clearance below `lower_deck`) using [resources/stage3_renderer.mjs](./resources/stage3_renderer.mjs) via [scripts/render_stage3.mjs](./scripts/render_stage3.mjs):

- **Pre-VO `--check` + Pixel-Occupancy, Contrast & Motion Linter:**
  ```bash
  node .agents/skills/3d-explainer-video/scripts/render_stage3.mjs \
    --checks-in <topic-slug>/checks \
    --beats <topic-slug>/beat_sheet.json \
    --words <topic-slug>/word_timings.json \
    --check
  ```
- **Post-VO Full Video Composite:**
  ```bash
  set -euo pipefail
  rm -f <topic-slug>/remotion_comp.mp4
  node .agents/skills/3d-explainer-video/scripts/render_stage3.mjs \
    --video <topic-slug>/base_3d.mp4 \
    --beats <topic-slug>/beat_sheet.json \
    --words <topic-slug>/word_timings.json \
    --out <topic-slug>/remotion_comp.mp4
  ```
  *(If Playwright hits a transient 30s screenshot timeout mid-loop, delete the partial `remotion_comp.mp4` and retry cleanly before Stage 4.)*

### Visual Critic Subagent Gate (Mandatory Before Delivery — 4 Frames Max)
Once `render_stage3.mjs --check` passes all automated occupancy, contrast, clearance, and motion-delta gates, spawn **1 disposable `visual-critic` subagent** (do **not** load PNGs into the Main Agent's context):
1. **Select Exactly 4 High-Signal PNGs** from `<topic-slug>/checks_stage3/`:
   - **Frame 1 (Hook Opening):** `stage3_beat_0_01_open_*.png` (`t = 0.12s`)
   - **Frame 2 (Core Mechanism Peak):** primary mechanism beat `stage3_beat_*_02_sc*_*.png` (or midpoint)
   - **Frame 3 (Overlay / Caption Seam):** busiest Stage 3 card/chart/equation frame (`stage3_beat_*_03_mid_*.png` or `04_exit`)
   - **Frame 4 (Payoff / Finale):** final beat `stage3_beat_<last>_03_mid_*.png` (or `04_exit`)
2. **Minimal Self-Contained Brief (Low Token Footprint):** Pass *only* a 4-line summary of the Short (topic, real-world setting, intended visual proof per frame, and caption lines for those 4 timestamps) plus those 4 PNG paths. Do **not** pass `index.html`, `SKILL.md`, `visual_spec.md`, or the remaining PNGs.
3. **4-Pillar Director's Rubric:** Instruct `visual-critic` to evaluate only:
   - **3-Second Scroll-Stop Test:** Is Frame 1 immediately intriguing, crisp, and visually unmistakable without sound?
   - **Visual-Narration Lock:** Do Frames 2–4 visually *prove* what the narrator is saying at those timestamps (not generic background motion)?
   - **3D Craft, Grounding & Readability:** Zero floating/clipped props, zero raw untextured primitives, zero UV stretching, crisp 3-layer depth & silhouette, readable Stage 3 cards/captions over bright skies, `>= 24px` caption clearance, and zero bottom Shorts UI overlap (`y >= 1580px`).
   - **Visual Polish:** Any obvious lighting blowout, muddy contrast, or awkward framing.
4. **Strict Output & Bounded Fix Loop:** Require the Critic to reply with either **`PASS`** or a **max-5-bullet actionable fix list** (naming exact frame + defect + concrete fix). Shut down `visual-critic` immediately after it replies. If fixes are returned, apply them in **one** focused edit pass in the Main Agent, re-run `--all-beats --check` + `render_stage3.mjs --check`, and (only if major visual changes were made) run at most **1** follow-up Critic check on just the changed frame(s).

---

## Stage 4: Render & Audio Master Assembly

Execute [scripts/master_assemble.sh](./scripts/master_assemble.sh) to produce a `60fps` `yuv420p` master with `-14 LUFS` normalized audio ready for DaVinci Resolve or upload:
```bash
bash .agents/skills/3d-explainer-video/scripts/master_assemble.sh \
  --video <topic-slug>/remotion_comp.mp4 \
  --vo <topic-slug>/vo_synced.wav \
  --sfx <topic-slug>/sfx_stem.wav \
  --out <topic-slug>/master_short.mp4
```
*(Adjust `--sfx-db -18` or add `--prores` if custom SFX gain or a DaVinci ProRes master is requested.)*
Confirm the final `ffprobe` summary printed by `master_assemble.sh` reports `1080x1920`, `60/1` fps, `yuv420p`, and `-14.0 LUFS`.
