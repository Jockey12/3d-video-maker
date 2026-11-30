---
name: 3d-explainer-video
description: End-to-end deterministic 3D explainer Shorts workflow (1080x1920, 60fps, dark-mode Three.js/Blender + Remotion + FFmpeg). Use when planning, scripting, animating, rendering, or assembling a new explainer Short.
---

# 3D Explainer Shorts Workflow

Follow this 4-stage pipeline in order whenever creating or updating a Short. Read [references/visual_spec.md](./references/visual_spec.md) and [references/stage_schemas.md](./references/stage_schemas.md) before generating assets.

## Mandatory Pre-Ideation Deduplication Gate (Before Stage 1)
Whenever ideating a new video (before choosing a topic or creating `<topic-slug>/`):
1. **Scan all local working & output folders** (YouTube RSS excludes private, unlisted, and scheduled drafts):
   - Check every workspace root topic folder (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`), `./work/*/beat_sheet.json` and `./work/*/script.txt`, `./swarm-state/manifest.json`, and `./output/` (`*-meta.md` / video titles).
2. **Sync & inspect the YouTube RSS feed** (if `.agents/skills/video-swarm/scripts/fetch_youtube_rss.py` and `youtube_channel.json` are configured, or `./swarm-state/youtube_history.json` exists):
   - Run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (with network access if sandboxed, falling back to `./swarm-state/youtube_history.json` if offline) and inspect every published `title`, `url`, and `description`.
3. **Reject any concept overlap**: Never propose or create a video that shares a core phenomenon, physical mechanism, hook, or metaphor with any published or local working-folder video—even under a different title or slug. Pick a completely fresh, non-overlapping concept before proceeding to Stage 1.

## Interactive Intake Protocol (Idea → Three.js Scene → Voiceover → YouTube MP4)
When the user starts from a topic idea and supplies the voiceover separately:
1. **On Video Idea (Step 1 — Script + Complete Three.js 3D Scene + Procedural SFX):**
   - Create `<topic-slug>/`, run **Stage 1** to write `<topic-slug>/beat_sheet.json`, then run `node .agents/skills/3d-explainer-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json --init-only --out-dir <topic-slug>` to validate beat continuity and generate `<topic-slug>/segments.js` + `<topic-slug>/script.txt`.
   - Immediately run **Stage 2** to build the complete deterministic `<topic-slug>/index.html` driven dynamically by `window.BEATS` / `window.TOTAL_DURATION` from `segments.js` (never hardcode beat start/end seconds inside `index.html`), including a deterministic `OfflineAudioContext` procedural SFX graph (`window.renderSfxWav()`) locked to `window.BEATS` and `state_changes`.
   - Run `capture_threejs.mjs <topic-slug>/index.html --check --sfx-out <topic-slug>/sfx_stem.wav` and inspect the keyframe PNGs in `<topic-slug>/checks/` (to verify `1080x1320` safe-zone framing and bloom) plus the `48 kHz` stereo WAV duration/levels. (Do not waste time rendering a full `2400`-frame `60fps` pass until the voiceover timing is locked, unless the user explicitly asks for a silent preview MP4.)
   - Present the `<topic-slug>/script.txt` narration and visual/SFX check summary to the user, and **wait for their voiceover file** (`.wav`, `.mp3`, `.m4a`).
2. **On Voiceover Delivery (Step 2 — Full Sync, Render & Master MP4):**
   - Run `scripts/sync_voiceover.mjs` to trim outer silence (`vo_synced.wav`), snap `beat_sheet.json` and `segments.js` to the real spoken pauses, and generate `word_timings.json`.
   - Because `<topic-slug>/index.html` reads `segments.js` dynamically for both 3D animation and `window.renderSfxWav()`, run a quick `--check` re-verify if beat ratios shifted dramatically, then immediately run full `60fps` `capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav` → Stage 3 `render_stage3.mjs` → Stage 4 `master_assemble.sh --sfx <topic-slug>/sfx_stem.wav` without pausing.
   - Deliver `<topic-slug>/master_short.mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14 LUFS`, `+faststart`) ready for YouTube Shorts upload.

## Stage 1: Script & Timestamped 3D Beat Sheet
- Write a 35–45s script (~155 WPM, 8–14 words per sentence) with a counterintuitive hook in the first 2.5 seconds.
- Output strict JSON at `<topic-slug>/beat_sheet.json` matching [references/stage_schemas.md](./references/stage_schemas.md) (`total_duration_sec` and `beats[]` with `start_sec`, `end_sec`, `narration`, optional `tts_narration`, `on_screen_text`, `camera`, `scene_action`, `sfx_cue`).
- Keep `narration` clean spoken text (for Remotion word-level captions) and populate `tts_narration` with inline `<>` expression blocks for Google AI Studio speech generation using **only** the supported tag allowlist:
  - Breathing/Exhaling: `<breath>`, `<heavy breath>`, `<exhales>`, `<pant>`
  - Laughter: `<laugh>`, `<chuckle>`, `<giggle>`, `<snicker>`, `<cackle>`
  - Reactions/Sounds: `<gasp>`, `<cough>`, `<sneeze>`, `<throat-clearing>`, `<snort>`, `<sob>`, `<cry>`, `<whimper>`, `<groan>`, `<yawn>`, `<shout>`, `<shriek>`, `<scream>`, `<moan>`, `<growl>`, `<grunt>`, `<grr>`, `<hiss>`, `<tsk>`
  - Pauses: `<short pause>`, `<long pause>`
  - Whispering: `<whispers>`, `<whispering>`
  Never invent unsupported tags (e.g., `<emphatic>`, `<curious>`). `sync_voiceover.mjs --init-only` writes `<topic-slug>/script.txt` from `tts_narration` (falling back to `narration`) and strips `<...>` tags from caption timings automatically.
- Also write `<topic-slug>/script.txt` (paste-ready narration lines with inline `<>` expression blocks for Google AI Studio TTS).
- Enforce a distinct physical 3D state change every 2–4 seconds, and verify `beats[]` are contiguous from `0` to `total_duration_sec`.

### Voiceover Sync (Run as soon as the user supplies the voiceover file)
- Align `beat_sheet.json` and generate word-level timings from the real voiceover audio:
  ```bash
  node .agents/skills/3d-explainer-video/scripts/sync_voiceover.mjs <topic-slug>/beat_sheet.json <voiceover_file> --out-dir <topic-slug>
  ```
- This produces `<topic-slug>/vo_synced.wav` (`48kHz` stereo, `80Hz` high-pass, outer silence trimmed), updates `beat_sheet.json` (`beats[]` + `state_changes` + `sfx_cue` remapped to natural pauses), writes `<topic-slug>/segments.js` (`window.BEATS`, `window.TOTAL_DURATION`), and outputs `<topic-slug>/word_timings.json`. (Pass `--whisper-json <path>` if ASR word timestamps are available.)

## Stage 2: Deterministic 3D Scene Generation
Choose the engine requested (default to Three.js unless Blender Geometry Nodes are needed):
- **Three.js path:** Generate a single-file `<topic-slug>/index.html` loading `<topic-slug>/segments.js` (never hardcode estimated durations) and exposing `window.renderAtTime(t)`, `window.TOTAL_DURATION`, `window.READY = true`, and an `OfflineAudioContext` procedural SFX synthesizer `window.renderSfxWav()` (returning a `48 kHz` stereo peak-normalized `-1.0 dBFS` WAV base64 string synced to `window.BEATS` and `state_changes`, plus optional click-to-preview when `!navigator.webdriver`). Never use `requestAnimationFrame` or `THREE.Clock`; drive all transforms, shader uniforms, and audio cues purely from `t` / `BEATS`. Prefer local/installed `three` if rendering offline.
- **Blender path:** Generate a `bpy` script targeting `1080x1920` at `60fps` that reads `beat_sheet.json`, reuses `GN_NodeGrid`, `GN_PacketStream`, and `GN_GlowWire` node groups, and saves `//scene_built.blend`.
- **Visual & SFX check:** Before running a full 60fps render, capture 2–3 keyframe snapshots (or trigger Blender MCP viewport renders) and extract the procedural SFX stem to verify framing inside the center `1080x1320` safe zone, bloom intensity, and WAV cue levels:
  ```bash
  node .agents/skills/3d-explainer-video/scripts/capture_threejs.mjs <topic-slug>/index.html --check --sfx-out <topic-slug>/sfx_stem.wav
  ```
  Inspect the PNGs in `<topic-slug>/checks/` before full capture.
- Capture the `60fps` base video (and re-timed SFX stem):
  ```bash
  node .agents/skills/3d-explainer-video/scripts/capture_threejs.mjs <topic-slug>/index.html --out <topic-slug>/base_3d.mp4 --sfx-out <topic-slug>/sfx_stem.wav
  ```

## Stage 3: Remotion Kinetic Typography & HUD
- Composite the base 3D video with synchronized word-level captions (`y = 1420px`, `#38BDF8` active word highlight, critically damped `spring` with `damping: 200`), technical HUD callout badges, and a `3px` top progress bar (with **no** top brand/channel logo pill) using [resources/remotion/](./resources/remotion/) via [scripts/render_stage3.mjs](./scripts/render_stage3.mjs):
  ```bash
  node .agents/skills/3d-explainer-video/scripts/render_stage3.mjs \
    --video <topic-slug>/base_3d.mp4 \
    --beats <topic-slug>/beat_sheet.json \
    --words <topic-slug>/word_timings.json \
    --out <topic-slug>/remotion_comp.mp4
  ```
- Pass `--check` first if needed to inspect Stage 3 caption placement and HUD contrast in `checks_stage3/`.

## Stage 4: Render & Audio Master Assembly
- Execute [scripts/master_assemble.sh](./scripts/master_assemble.sh) to produce a `60fps` `yuv420p` master with `-14 LUFS` normalized audio ready for DaVinci Resolve or upload:
  ```bash
  bash .agents/skills/3d-explainer-video/scripts/master_assemble.sh \
    --video <topic-slug>/remotion_comp.mp4 \
    --vo <topic-slug>/vo_synced.wav \
    --sfx <topic-slug>/sfx_stem.wav \
    --out <topic-slug>/master_short.mp4
  ```
  (Adjust `--sfx-db -18` or add `--prores` if custom SFX gain or a DaVinci ProRes master is requested.)
- Confirm the final `ffprobe` summary printed by `master_assemble.sh` reports `1080x1920`, `60/1` fps, `yuv420p`, and `-14.0 LUFS`.
