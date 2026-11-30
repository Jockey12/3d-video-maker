---
name: video-swarm
description: Multi-agent /swarm orchestrator that wraps the 3d-explainer-video skill to ideate, build, render, and verify N isolated 3D explainer Shorts in parallel, waits for user voiceover audio clips to sync and master final videos, and outputs a thumbnail, title, and description per finished Short. Use when creating multiple Shorts in batch via /video-swarm.
---

# Video Swarm Orchestrator

Orchestrate parallel creation of `N` distinct 3D explainer Shorts using `/swarm` while delegating **all** scripting, 3D scene, SFX, Remotion, and mastering rules to [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md).

## Coordinator Rules

- Load and follow the built-in `swarm` skill for board coordination (`swarm`, `post_message`, `read_board`, `swarm_wait`).
- **Do not** write scripts, Three.js code, or run video renders yourself—delegate all technical work to `@ideator`, `@worker-1`..`@worker-N`, and `@verifier`.
- Always spawn workers with `workspace: "inherit"` so every agent shares `./swarm-state/`, `./output/`, and `.agents/skills/3d-explainer-video/`, while enforcing strict per-video directory isolation inside `./work/video-[i]/`.
- Never duplicate domain rules from [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md); instruct workers to read and follow it directly.
- **Automatic subagent shutdown**: Shut down finished subagents/workers immediately via `swarm{action:"kill", name:"..."}` whenever their phase or the overall job is done—never leave completed subagents running/waiting after verification or ask the user whether to shut them down.

---

## Step 0: Dynamic Count & Topic Parsing

Parse the user's request before launching the swarm:
1. **Target count `N`**: Extract the integer count of videos requested (default to `3` if unspecified).
2. **Theme / constraints**: Extract any topic focus, series theme, engine preference, or style constraints.
3. **Initialize directories**: Ensure `./swarm-state/`, `./work/`, and `./output/` exist, and create `./swarm-state/notes.md` with a brief header (`# Swarm Shared Notes`) if missing.
4. **YouTube RSS & Local Folder Deduplication Sync**:
   - Check `.agents/skills/video-swarm/youtube_channel.json` (or any `@handle` / `UC...` Channel ID the user included in the prompt).
   - If a channel is configured (or provided in the prompt), run `python3 .agents/skills/video-swarm/scripts/fetch_youtube_rss.py` (adding `--handle <@handle> --save` or `--channel-id <UC...> --save` on first setup) to populate `./swarm-state/youtube_history.json`. (Because this hits `youtube.com`, run that single sync command with network access if needed.)
   - If `youtube_channel.json` is empty and no channel was provided, ask the user once for their YouTube `@handle` or `UC...` Channel ID (or proceed without RSS sync if they prefer to skip).
   - Remember that YouTube RSS **only** lists publicly published uploads—private, unlisted, and scheduled videos must be caught by scanning local working folders (`./work/*/beat_sheet.json`, `./output/`, `./swarm-state/manifest.json`, and root topic folders).

Name the swarm via `swarm{action:"title", title:"video-swarm (<N> videos)"}` (and add `narrator` / `monitor` only if `swarm_narrator` / `swarm_monitor` appear in your skill list, per `/swarm`).

---

## Phase 1 — Centralized Ideation & Deduplication (`@ideator`)

Before spawning any build workers, spawn a single `@ideator` worker:
- **Assignment**:
  1. Read `.agents/skills/3d-explainer-video/SKILL.md` and `.agents/skills/3d-explainer-video/references/stage_schemas.md` to follow its ideation, hook, and duration guidelines.
  2. **Exhaustive deduplication check**: Inspect ALL local working folders (`*/beat_sheet.json`, `*/script.txt`, `*/index.html` `<title>`, `./work/*/beat_sheet.json`, `./work/*/script.txt`, `./output/*-meta.md`), `./swarm-state/manifest.json`, and `./swarm-state/youtube_history.json` (both published RSS entries and private/scheduled local drafts) so no generated concept overlaps any existing topic, underlying mechanism, metaphor, or hook.
  3. Generate `N` completely distinct, non-overlapping video concepts matching the user's theme/constraints—avoiding formulaic/templated hooks, repeated visual tropes, or predetermined patterns across the batch.
  4. Write `./swarm-state/manifest.json` using this exact schema:
     ```json
     {
       "count": 3,
       "videos": [
         {
           "id": "video-1",
           "title": "Short descriptive title",
           "concept": "Distinct core hook, 3D visual metaphor, and angle",
           "status": "pending",
           "outputPath": "./output/video-1.mp4"
         }
       ]
     }
     ```
  5. Post `@coordinator` with the `#seq` summary once `manifest.json` is written.

Wait for `@ideator` to finish and verify `./swarm-state/manifest.json` contains `N` valid, distinct entries before proceeding to Phase 2, then immediately shut down `@ideator` (`swarm{action:"kill", name:"ideator"}`).

---

## Phase 2 — Isolated Parallel Execution (`@worker-1` .. `@worker-N`)

Spawn `N` parallel workers (`worker-1` through `worker-N`, or `swarm{action:"add", name:"worker", tasks:[...], workspace:"inherit"}`), one per entry in `./swarm-state/manifest.json`.

Every worker's brief **must** enforce these rules:
1. **Strict workspace isolation**: Create and operate exclusively inside `./work/video-[i]/` (matching its `id`, e.g., `./work/video-1/`). Never read, write, copy, or delete inside any sibling `./work/video-[j]/`.
2. **Creative independence (no templates or deterministic reuse)**: Do not clone or reuse scene templates, fixed RNG seeds, boilerplate 3D layouts, camera choreography, beat durations, or narration structures from existing workspace projects or sibling workers. Author each video's script, 3D visual metaphor, geometry/shaders, motion, and SFX cues independently from its assigned `manifest.json` concept.
3. **Delegate to `3d-explainer-video`**: Read `.agents/skills/3d-explainer-video/SKILL.md` and its `references/` first, then execute **Stage 1** and **Stage 2** inside `./work/video-[i]/` using **only** its assigned `title` and `concept` from `./swarm-state/manifest.json`:
   - **Stage 1**: Write `./work/video-[i]/beat_sheet.json` and run `sync_voiceover.mjs --init-only --out-dir ./work/video-[i]` to generate `segments.js` and `script.txt` (TTS narration ready for voiceover generation).
   - **Stage 2**: Build `./work/video-[i]/index.html` dynamically driven by `segments.js` + `OfflineAudioContext` SFX, run `--check`, and inspect keyframe PNGs in `./work/video-[i]/checks/`.
   - **Base Video Export (under `render.lock`)**: Acquire `./swarm-state/render.lock`, run `capture_threejs.mjs` to produce `./work/video-[i]/base_3d.mp4` and `./work/video-[i]/sfx_stem.wav`, mux `base_3d.mp4` + `sfx_stem.wav` (or copy `base_3d.mp4` if silent) to `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`), and release `./swarm-state/render.lock`.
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
   - If a worker discovers a Playwright/Chromium/FFmpeg flag fix, Remotion issue, or Three.js shader/timing workaround, it appends a concise bullet (tagged with `[video-i]`) to `./swarm-state/notes.md` so sibling workers avoid hitting the same issue. Keep `notes.md` strictly technical—never share creative templates, scene skeletons, or boilerplate scripts.
3. **Render Resource Guard (`./swarm-state/render.lock`)**:
   - Stage 1 scripting and Stage 2 scene authoring run **in parallel** across all `N` workers.
   - **Before** launching heavy headless browser capture (`capture_threejs.mjs`), Remotion (`render_stage3.mjs`), or FFmpeg encoding (`master_assemble.sh`), a worker **must** acquire `./swarm-state/render.lock` (e.g., atomic `mkdir ./swarm-state/render.lock` retry loop; write its PID/timestamp inside, and check for stale locks if needed).
   - Always release `./swarm-state/render.lock` (`rm -rf ./swarm-state/render.lock` in a `trap` / `finally` block) immediately after rendering finishes, even on failure, so sibling workers are never deadlocked.

---

## Phase 4 — Verification & Voiceover Wait Gate (`@verifier`)

Once all `N` workers finish (`done` or `failed`), spawn (or message) `@verifier`:
- **Verifier Checks**:
  1. Confirm `./output/video-1.mp4` through `./output/video-[N].mp4` all exist and are non-empty.
  2. Run `ffprobe` on each `./output/video-[i].mp4` to verify `1080x1920`, `60fps`, `yuv420p`, and duration matching `./work/video-[i]/beat_sheet.json` (`total_duration_sec`).
  3. Confirm `./work/video-[i]/script.txt` exists and is non-empty for every video, and verify outputs are distinct across the batch (not cloned scripts, layouts, or duplicate renders).
  4. Report pass/fail details per video back to `@coordinator`.
- If any video fails verification, re-dispatch that `@worker-[i]` (or a fresh replacement) to fix it and re-verify before continuing.
- Verify `./swarm-state/render.lock` is removed if no renders are active, and shut down `@verifier` (`swarm{action:"kill", name:"verifier"}`) once Phase 4 verification passes.

### Mandatory Voiceover Wait Gate

Once all `N` videos are verified:
1. Present a clean summary table to the user:
   | ID | Title | Status | Duration | Resolution | Output | Script |
   | --- | --- | --- | --- | --- | --- | --- |
2. Include or link each video's `./work/video-[i]/script.txt` so the user can generate/record the voiceovers.
3. **Stop and wait for the user to send the voiceover audio clips** (`.wav`, `.mp3`, `.m4a`, specifying or naming which clip corresponds to `video-1` .. `video-N`). Keep `@worker-1`..`@worker-N` parked until voiceover syncing completes; if the user explicitly opts out of voiceover sync, immediately post `[done] <summary>` and shut down all remaining subagents (`worker-1`..`worker-N` and `monitor` if active).

---

## Phase 5 — Voiceover Sync & Final Master Assembly (On User Audio Delivery)

When the user supplies the voiceover audio clip(s):
1. Map each supplied audio clip to its target `video-[i]` in `./swarm-state/manifest.json` (ask only if a mapping is ambiguous).
2. Post to each corresponding `@worker-[i]` (or spawn a fresh worker if previously killed) to run the voiceover-sync and mastering stages from [3d-explainer-video/SKILL.md](../3d-explainer-video/SKILL.md) inside `./work/video-[i]/`:
   - Run `sync_voiceover.mjs` against `./work/video-[i]/beat_sheet.json` and the supplied audio clip to produce `vo_synced.wav`, updated `beat_sheet.json` / `segments.js`, and `word_timings.json`.
   - Acquire `./swarm-state/render.lock`, run `--check` if timing ratios shifted sharply, then run full 60fps `capture_threejs.mjs` -> Stage 3 `render_stage3.mjs` -> Stage 4 `master_assemble.sh --sfx ./work/video-[i]/sfx_stem.wav`.
   - Export the final mastered file (`./work/video-[i]/master_short.mp4`) to `./output/video-[i].mp4` and release `./swarm-state/render.lock`.
   - **Publish Assets (required once mastering is done)**:
     - **Thumbnail**: Generate a unique, high-contrast thumbnail image for the Short at `./output/video-[i]-thumb.png` (captured from a peak hero frame or crafted via `image-generator`, never a recycled template across videos).
     - **Title & Description**: Write a ready-to-upload YouTube Shorts **Title** and **Description** (with core takeaway and relevant hashtags) tailored to the final synced script at `./output/video-[i]-meta.md`.
3. Once synced workers finish, spawn (or message) `@verifier` to confirm every synced `./output/video-[i].mp4` (`1080x1920`, `60fps`, `yuv420p`, `-14.0 LUFS` audio, non-empty), verify `./output/video-[i]-thumb.png` and `./output/video-[i]-meta.md` exist and are non-empty, and re-dispatch any failed item before completing.
4. As soon as all deliverables pass verification, post `[done] <summary>` (if `@monitor` is active), **immediately shut down all remaining subagents** (`worker-1`..`worker-N`, `verifier`, and `monitor` if active via `swarm{action:"kill"}` — do not wait for user confirmation), and present the final summary table (including each video's **Title**, **Description**, thumbnail link, and MP4 path) to the user.
