# Stage Data & Interface Schemas

Strict contracts shared across Stages 1–4. Validate JSON artifacts against these schemas before running downstream stages.

---

## Pre-Stage 1: `creative_history.json` (Cross-Run Divergence Ledger)

Stored at `./creative_history.json` (or `./swarm-state/creative_history.json` in batch mode). Read before brainstorming and append after Stage 1 so consecutive runs never recycle the same topics, hooks, storytelling structures, lighting moods, palettes, or sound textures:

```json
{
  "version": 1,
  "videos": [
    {
      "slug": "truss-triangle-rigidity",
      "title": "Why Every Bridge Uses Triangles",
      "domain": "civil-engineering",
      "story_archetype": "side_by_side_showdown",
      "hook_style": "live_physical_failure",
      "lighting_mode": "outdoor_daylight",
      "color_story": { "primary": "#2563EB", "conflict": "#F97316", "resolve": "#10B981" },
      "signature_3d_motion": "structural_load_deflection",
      "sfx_palette": "steel_tension_creak_and_snap",
      "created_at": "2026-11-30T19:00:00Z"
    }
  ]
}
```

---

## Stage 1: `beat_sheet.json`

### Required & Creative-Direction Structure

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["topic", "total_duration_sec", "beats"],
  "properties": {
    "topic": { "type": "string", "minLength": 1 },
    "domain": {
      "type": "string",
      "description": "Broad subject domain (e.g., everyday-engineering, optics, acoustics, biomechanics, civil-architecture, algorithms, earth-science, materials, probability)."
    },
    "story_archetype": {
      "type": "string",
      "enum": [
        "broken_intuition",
        "live_stress_test",
        "scale_dive",
        "side_by_side_showdown",
        "everyday_xray",
        "historical_blunder",
        "visual_proof"
      ],
      "description": "Rotate across runs so consecutive Shorts never repeat the same narrative formula."
    },
    "hook_style": {
      "type": "string",
      "description": "Specific opening hook strategy (e.g., visual_paradox, live_failure, impossible_number, split_second_contrast, falsifiable_claim — never cliché 'Did you know' openings)."
    },
    "real_world_example": {
      "type": "string",
      "description": "Concrete everyday/real-world scenario grounding the educational concept (e.g., pedestrians walking across a steel Warren truss bridge over a canyon river)."
    },
    "lighting_mode": {
      "type": "string",
      "enum": ["outdoor_daylight", "outdoor_golden_hour", "outdoor_overcast", "studio_dark"],
      "default": "outdoor_daylight",
      "description": "Default to outdoor realistic lighting for real-world physical, engineering, architectural, and everyday topics; use studio_dark only for microscopic/subatomic/pure-software scenes."
    },
    "color_story": {
      "type": "object",
      "description": "Subject-matched accent palette unique to this Short (avoid defaulting every video to identical cyan/red).",
      "properties": {
        "name": { "type": "string" },
        "primary": { "type": "string" },
        "conflict": { "type": "string" },
        "resolve": { "type": "string" }
      }
    },
    "sfx_palette": {
      "type": "string",
      "description": "Subject-matched procedural soundscape (e.g., steel_tension_creak, acoustic_phase_chimes, coastal_wind_and_buoy, tactile_glass_marimba)."
    },
    "rng_seed": {
      "type": "integer",
      "description": "Unique non-repeating integer seed generated for this video's procedural scatter/noise (never reuse hardcoded 42 or 1337)."
    },
    "loop_ending": {
      "type": "string",
      "description": "How the final beat resolves or visually/verbally loops back into Beat 0."
    },
    "engine": {
      "type": "string",
      "enum": ["threejs", "blender", "manim", "hybrid"],
      "default": "threejs"
    },
    "layout_archetype": {
      "type": "string",
      "enum": ["hero_with_deck", "split_compare", "equation_focus", "full_bleed_3d", "bento_grid"],
      "default": "hero_with_deck"
    },
    "backdrop_preset": {
      "type": "string",
      "enum": ["outdoor_sky", "outdoor_golden_hour", "outdoor_overcast", "infinite_grid", "polar_radar", "dot_lattice", "horizon_band", "void_vignette"],
      "default": "outdoor_sky"
    },
    "total_duration_sec": {
      "type": "number",
      "minimum": 35.0,
      "maximum": 45.0
    },
    "wpm_target": { "type": "number", "default": 155 },
    "beats": {
      "type": "array",
      "minItems": 4,
      "items": {
        "type": "object",
        "required": [
          "start_sec",
          "end_sec",
          "narration",
          "on_screen_text",
          "camera",
          "scene_action",
          "sfx_cue"
        ],
        "properties": {
          "id": { "type": "integer", "minimum": 0 },
          "label": { "type": "string" },
          "layout_archetype": {
            "type": "string",
            "enum": ["hero_with_deck", "split_compare", "equation_focus", "full_bleed_3d", "bento_grid"]
          },
          "caption_slot": {
            "type": "string",
            "enum": ["lower_default", "split_seam"],
            "default": "lower_default"
          },
          "start_sec": { "type": "number", "minimum": 0 },
          "end_sec": { "type": "number", "exclusiveMinimum": 0 },
          "narration": {
            "type": "string",
            "description": "Clean spoken text (6-13 words per sentence, no <> tags) used for word-level captions; beat 0 hook lands inside first 2.5s."
          },
          "tts_narration": {
            "type": "string",
            "description": "Google AI Studio TTS script line exported to script.txt using ONLY supported inline <> tags: <breath>, <heavy breath>, <exhales>, <pant>, <laugh>, <chuckle>, <giggle>, <snicker>, <cackle>, <gasp>, <cough>, <sneeze>, <throat-clearing>, <snort>, <sob>, <cry>, <whimper>, <groan>, <yawn>, <shout>, <shriek>, <scream>, <moan>, <growl>, <grunt>, <grr>, <hiss>, <tsk>, <short pause>, <long pause>, <whispers>, <whispering>."
          },
          "on_screen_text": {
            "oneOf": [
              { "type": "string" },
              {
                "type": "object",
                "required": ["caption"],
                "properties": {
                  "caption": { "type": "string" },
                  "hud_badges": {
                    "type": "array",
                    "items": { "type": "string" }
                  }
                }
              }
            ]
          },
          "camera": {
            "type": "object",
            "required": ["shot", "position", "target", "fov", "motion"],
            "properties": {
              "shot": { "type": "string" },
              "position": {
                "type": "array",
                "items": { "type": "number" },
                "minItems": 3,
                "maxItems": 3
              },
              "target": {
                "type": "array",
                "items": { "type": "number" },
                "minItems": 3,
                "maxItems": 3
              },
              "fov": { "type": "number", "minimum": 20, "maximum": 75 },
              "motion": { "type": "string" }
            }
          },
          "scene_action": {
            "type": "object",
            "required": ["summary", "state_changes"],
            "properties": {
              "summary": { "type": "string" },
              "state_changes": {
                "type": "array",
                "minItems": 1,
                "description": "Physical 3D state change every 2-4 seconds.",
                "items": {
                  "type": "object",
                  "required": ["at_sec", "action"],
                  "properties": {
                    "at_sec": { "type": "number" },
                    "action": { "type": "string" },
                    "target": { "type": "string" }
                  }
                }
              }
            }
          },
          "sfx_cue": {
            "type": "object",
            "required": ["cue", "at_sec"],
            "properties": {
              "cue": { "type": "string" },
              "at_sec": { "type": "number" },
              "gain_db": { "type": "number" }
            }
          },
          "zone_overlays": {
            "type": "array",
            "description": "Stage 3 motion-graphics cards/charts/equations bound to layout_archetype zones and beat-normalized enter_u / trigger_word.",
            "items": {
              "type": "object",
              "required": ["zone", "type"],
              "properties": {
                "id": { "type": "string" },
                "zone": { "type": "string", "enum": ["top_zone", "lower_deck", "lower_stage", "mid_left", "mid_right"] },
                "type": { "type": "string", "enum": ["thesis_header", "equation", "line_chart", "bar_compare", "metric_card", "truth_table", "split_card"] },
                "variant": { "type": "string", "enum": ["floating", "compact", "glass"], "description": "Card chrome mode; defaults: floating for thesis_header, compact for equation/metric_card, glass for charts/decks." },
                "chrome": { "type": "string", "enum": ["floating", "compact", "glass"] },
                "tone": { "type": "string", "enum": ["cyan", "red", "mint", "amber", "violet", "slate"] },
                "enter_u": { "type": "number", "minimum": 0, "maximum": 0.95 },
                "exit_u": { "type": "number", "minimum": 0.05, "maximum": 1 },
                "trigger_word": { "type": "string" },
                "highlight_word": { "type": "string" },
                "highlight_u": { "type": "number", "minimum": 0, "maximum": 1 },
                "content": { "type": "string" },
                "props": { "type": "object" }
              }
            }
          }
        }
      }
    }
  }
}
```

### Beat-Sheet Validation Invariants
1. `beats[0].start_sec === 0`.
2. For every `i > 0`: `beats[i].start_sec === beats[i - 1].end_sec` (exact continuity).
3. `beats[beats.length - 1].end_sec === total_duration_sec`.
4. Hook constraint: `beats[0]` delivers the opening visual + spoken hook within `0.0–2.5s` (either `beats[0].end_sec <= 2.5`, or the opening sentence of `beats[0].narration` finishes within `2.5s` with an immediate `state_changes` hit inside `0.0–2.5s`).
5. Sentence pacing: keep narration sentences `6–13` words at `~155 WPM` (~`2.58 words/sec`), totaling `~90–116` words across `35–45s`.
6. State-change cadence: consecutive timestamps across all `scene_action.state_changes[].at_sec` must differ by `2.0–4.0s` (never static for `> 4s`).

---

## Stage 2: Engine Interfaces

### Three.js Module Contract (`index.html`)
`capture_threejs.mjs` expects the page to expose:

```ts
interface ThreeExplainerApp {
  READY: boolean;                   // true after assets & initial frame render
  TOTAL_DURATION: number;           // seconds, matches beat_sheet.json total_duration_sec
  renderAtTime(t: number): void;    // pure frame-accurate seekable render for t in [0, TOTAL_DURATION]
  renderSfxWav?(): Promise<string>; // optional OfflineAudioContext 48kHz stereo WAV (base64) synced to BEATS
  BEATS?: Array<{                   // optional, used by --check to sample keyframe midpoints
    label?: string;
    start_sec: number;
    end_sec: number;
  }>;
}
```

### Blender `bpy` Script Contract (`build_scene.py`)
- Reads `beat_sheet.json` path (via CLI `-- --beat-sheet beat_sheet.json` or relative path).
- Configures `scene.render.resolution_x = 1080`, `resolution_y = 1920`, `fps = 60`.
- Reuses node groups named exactly `GN_NodeGrid`, `GN_PacketStream`, and `GN_GlowWire` (appending from a library `.blend` or constructing them cleanly if absent).
- Drives animations via `frame / 60.0` drivers or frame-accurate keyframes derived from `beat_sheet.json`.
- Saves `bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath("//scene_built.blend"))`.

### Optional Manim `ThreeDScene` Contract (`scene.py`, Preflight-Gated)
- Selected only when `manim` (+ `latex` and `dvisvgm` if `MathTex` is used) is verified on `PATH`.
- Reads `beat_sheet.json` dynamically at render time (never hardcoding `run_time` seconds) and pads each beat to exact cumulative `round(beat.end_sec * 60) / 60` at `1080x1920 @ 60fps` (`manim -r 1080,1920 --fps 60`).
- Exports `base_3d.mp4` (or `--transparent` RGBA overlay for `"hybrid"` compositing over Three.js).

### `checks/checks_manifest.json` (Emitted by `capture_threejs.mjs --check`)
Pairs Stage 2 PNGs (openings, state-change peaks, midpoints, beat exits, and `0.25s` temporal delta pairs) with exact timestamps so `render_stage3.mjs --checks-in checks/ --check` composites and runs the Pixel-Occupancy, Contrast & Motion Linter without needing an MP4:

```json
{
  "total_duration_sec": 38.0,
  "items": [
    { "index": 0, "time": 0.12, "tag": "beat_0_01_open_hook", "kind": "opening", "file": "beat_0_01_open_hook.png", "beat_id": 0, "layout_archetype": "hero_with_deck" },
    { "index": 1, "time": 0.45, "tag": "motion_delta_hook_a", "kind": "delta_a", "delta_pair_id": "hook", "file": "motion_delta_hook_a.png", "beat_id": 0, "layout_archetype": "hero_with_deck" },
    { "index": 2, "time": 0.70, "tag": "motion_delta_hook_b", "kind": "delta_b", "delta_pair_id": "hook", "file": "motion_delta_hook_b.png", "beat_id": 0, "layout_archetype": "hero_with_deck" }
  ]
}
```

---

## Stage 3: `word_timings.json` (Single-Source Stage 3 Input)

Generated automatically by `scripts/sync_voiceover.mjs` in **both** `--init-only` (`"estimated": true`) and audio-sync (`"estimated": false`) modes. [scripts/render_stage3.mjs](../scripts/render_stage3.mjs) and [resources/remotion/src/WaitWhyOverlay.tsx](../resources/remotion/src/WaitWhyOverlay.tsx) share [resources/stage3_renderer.mjs](../resources/stage3_renderer.mjs) and read `beat_sheet.json` alongside `word_timings.json`:

```json
{
  "total_duration_sec": 38.0,
  "estimated": false,
  "layout_archetype": "hero_with_deck",
  "words": [
    { "word": "Every", "start_sec": 0.04, "end_sec": 0.28, "beat_id": 0 },
    { "word": "online", "start_sec": 0.28, "end_sec": 0.58, "beat_id": 0 }
  ],
  "hud_badges": [],
  "zone_overlays": [
    {
      "id": "ov_example",
      "beat_id": 0,
      "layout_archetype": "hero_with_deck",
      "zone": "lower_deck",
      "type": "bar_compare",
      "tone": "cyan",
      "start_sec": 1.42,
      "end_sec": 2.35,
      "props": { "title": "COMPARISON", "items": [] }
    }
  ]
}
```

### Stage 3 Defaults
- Caption anchor: `y = 1420` (`px`) default (`y = 960` when `caption_slot: "split_seam"`), horizontally centered (`x = 540`), 3–5 words per phrase.
- Active word color: derived from the video's `color_story.primary` (default `#38BDF8`); spoken words: `#F8FAFC`.
- Spring config: critically damped `{ damping: 200 }` at `fps = 60`.
- Top progress bar: `4px` height at `y = 0`.

---

## Stage 4: Master Output Specification

| Artifact | Resolution & Rate | Codec / Format | Audio |
| :--- | :--- | :--- | :--- |
| `base_3d.mp4` | `1080x1920 @ 60fps` | `H.264`, `yuv420p`, `CRF 18` | Silent (or temp VO) |
| `remotion_comp.mp4` | `1080x1920 @ 60fps` | `H.264`, `yuv420p`, `CRF 16–18` | Silent or pre-mix |
| `master_short.mp4` | `1080x1920 @ 60fps` | `H.264`, `yuv420p`, `bt709`, `+faststart` | `AAC 256k`, `48kHz` stereo, **`-14 LUFS`** |
