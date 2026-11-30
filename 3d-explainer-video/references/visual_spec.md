# 3D Explainer Visual & Technical Specification

Reference specification for all 4 stages of the 3D explainer Shorts pipeline.

---

## 1. Frame Format & Safe Zones

| Property | Value | Notes |
| :--- | :--- | :--- |
| Resolution | `1080 x 1920` (9:16) | Exact viewport & render target (`deviceScaleFactor: 1`) |
| Frame Rate | `60 fps` | Deterministic `t = frame / 60` |
| Color Space | Rec. 709 (`bt709`), sRGB UI | Pixel format `yuv420p` for delivery |
| Target Length | `35–45 s` | `2100–2700` frames at `60 fps` |

### Vertical Safe-Zone Map (`y = 0` top to `y = 1920` bottom)

```text
y = 0..3px       ── 3px Top Progress Bar (#38BDF8 over subtle slate track)
y = 40..220px    ── Top Technical HUD Callout Badges (no channel logo pill)
y = 260..1580px  ── Center Safe Zone (1080 x 1320)
                    • Primary 3D hero geometry framed cleanly in y: 280..1340px
                    • Technical HUD callout badges inside x: 64..1016px
y = 1420px       ── Synchronized Word-Level Captions (anchored vertically at 1420px)
y = 1580..1920px ── Bottom Exclusion Zone (Shorts title, handle, & action UI)
```

- **Never** place essential 3D focal geometry, axis labels, or callout badges below `y = 1360px` where captions sit, or inside `y > 1580px` where platform chrome covers them.
- Keep left/right margins at least `64px` (`x: 64..1016px`) for all HUD elements and text.

---

## 2. Dark-Mode Color Palette & Materials

| Role | Hex | Usage |
| :--- | :--- | :--- |
| Studio Background | `#070A12` / `#080B12` | Base void; optional radial studio backdrop (`#141D34` center → `#0B101D` → `#05070D` edge) |
| Primary Accent | `#38BDF8` | Active caption word highlight, progress bar, anti-signal / precision beams, HUD borders |
| Accent Tint | `#7DD3FC` | Subtle specular glow, secondary badge text |
| Conflict / Signal | `#FF4D5A` | Incoming noise, error terms, thermal/stress spikes, contrast rim light |
| Resolution / Valid | `#34D399` | Cancellation equilibrium, verified state, output packets (`#D1FAE5` core) |
| Warm Metallic / Energy | `#F59E0B` / `#D97706` | Copper coils, electron/packet cores, warning indicators |
| Structural Slate | `#20293D` / `#1E2536` | Machined housings, PCBs, dark matte enclosures (`roughness: 0.38–0.55`) |
| Titanium / Trim | `#94A3B8` | Brushed frames, scale ticks, secondary HUD labels (`roughness: 0.22`, `metalness: 0.85`) |
| Primary Text | `#F8FAFC` | Captions, headline numbers, high-contrast labels |

---

## 3. Studio Lighting & Bloom Discipline

- **3-Point + Colored Rim Rig:**
  - Soft cool hemisphere fill (`#A5C4FF` sky / `#101624` ground, intensity `~0.85`).
  - Warm-neutral front-top key light (`#FFF6EA`, directional).
  - Opposing colored rim lights (`#FF4D5A` left-back, `#38BDF8` right-back) to carve silhouettes off `#070A12`.
- **Tone Mapping:** `THREE.ACESFilmicToneMapping` (`toneMappingExposure` `1.10–1.22`) in Three.js; `AgX` or `ACES` in Blender.
- **Bloom Budget:**
  - Keep selective bloom restrained (`threshold >= 0.85`, `strength <= 0.45`, emissive intensity `0.6–1.4`).
  - During the Stage 2 visual check, reject blown-out halos that obscure adjacent HUD badges or mesh seams.

---

## 4. Stage 2 Engine Standards

### A. Three.js Deterministic Contract
- Single-file HTML/ES module (or self-contained module imported by `index.html`) exposing:
  - `window.renderAtTime(t)`: renders the exact scene state for time `t` in seconds (`0 <= t <= window.TOTAL_DURATION`).
  - `window.TOTAL_DURATION`: total Short duration in seconds matching `beat_sheet.json`.
  - `window.READY = true`: set only after textures, procedural meshes, fonts, and initial `renderAtTime(0)` complete.
  - Optional `window.renderSfxWav()`: `async` function using WebAudio `OfflineAudioContext(2, Math.ceil(TOTAL_DURATION * 48000), 48000)` to synthesize a deterministic `48 kHz` stereo `-1.0 dBFS` peak-normalized WAV (returned as base64) synced directly to `window.BEATS` and `state_changes` (avoiding harsh `2–5 kHz` clutter so VO consonants stay clear). Extracted by `capture_threejs.mjs --sfx-out <path>`.
  - Optional `window.BEATS` (or `window.SEGMENTS`): array of `{ label, start_sec, end_sec }` used by `capture_threejs.mjs --check` to sample representative frames.
- **Hard Determinism & Dynamic Re-Timing Rules:**
  - **NEVER** hardcode beat start/end seconds or total duration inside `index.html`; load `<script src="segments.js"></script>` and drive beat windows from `window.BEATS` and `window.TOTAL_DURATION` so `sync_voiceover.mjs` re-times the entire animation automatically once the real voiceover arrives.
  - **NEVER** call `requestAnimationFrame`, `setInterval`, `setTimeout` for animation, `Date.now()`, `performance.now()`, or `new THREE.Clock()`.
  - **NEVER** use unseeded `Math.random()`. Use a deterministic PRNG (`mulberry32(seed)`) for starfields, dust, or jitter.
  - Pre-allocate `BufferGeometry` / `InstancedMesh` buffers once at initialization and update transforms/attributes purely from `t`.
  - Use clean `smoothstep` transitions so outgoing beat props scale/fade to `0` cleanly without ghosting into the next beat.

### B. Blender (`bpy`) & Geometry Nodes Contract
- Target `1080x1920`, `60 fps` (`scene.render.fps = 60`, `fps_base = 1.0`).
- Reuse or link/build these standard Geometry Node groups when Geometry Nodes are requested:
  - `GN_NodeGrid`: procedural 3D lattice/node matrix parameterized by count, spacing, pulse phase, and active index.
  - `GN_PacketStream`: instanced energy/data packets traveling deterministically along spline curves driven by normalized phase `[0, 1]`.
  - `GN_GlowWire`: beveled curve conduit with deterministic traveling emissive mask along spline factor.
- Drive all procedural parameters strictly from frame expressions (`frame / 60.0`) or explicit F-curve keyframes (linear/bezier). Never rely on unbaked physics sims.
- Save the generated blend file to `//scene_built.blend` before rendering check frames or final passes.

---

## 5. Stage 3 Remotion Kinetic Typography & HUD

- **Composition:** `1080 x 1920`, `fps = 60`, `durationInFrames = Math.ceil(total_duration_sec * 60)`.
- **Base Video:** `<OffthreadVideo>` displaying Stage 2 render at `1:1` frame alignment.
- **Top Progress Bar:**
  - Fixed top bar: `height: 3px`, full `1080px` track (`rgba(148, 163, 184, 0.18)`), fill `#38BDF8` with width `${(frame / durationInFrames) * 100}%`.
- **Word-Level Synchronized Captions:**
  - Centered at `y = 1420px` (vertical center of caption block at `1420px`, max width `900px`, 1–2 lines visible per phrase window).
  - Font: bold geometric sans (`Inter`, `SF Pro Display`, or system sans), `700–800` weight, `48–56px`, tight tracking, subtle dark pill or crisp drop shadow for legibility over 3D glow.
  - **Active Word Highlight:** `#38BDF8` for the currently spoken word; `#F8FAFC` for upcoming/spoken words in the active phrase.
  - **Spring Physics:** Critically damped Remotion `spring({ frame: frame - wordStartFrame, fps: 60, config: { damping: 200 } })` for micro scale/opacity/translate entrance (zero bouncy overshoot).
- **Technical HUD Callout Badges:**
  - Dark frosted pill (`rgba(10, 15, 28, 0.84)`), `1.5px` border (`rgba(148, 163, 184, 0.34)` or `#38BDF8`), monospace/tabular readout (`Menlo, Monaco, Consolas, monospace`, `22–28px` — avoid `"SF Mono"` in Chromium DOM CSS as it can render tofu glyphs under headless sandboxed font matching), animated in/out with `spring({ ..., config: { damping: 200 } })`.
  - Include concise contextual telemetry (e.g. `BEAT 02 • PHASE INVERT`, `53 PRECISION BITS`, `-180° MIRROR`) aligned cleanly around the `1080x1320` safe zone.

---

## 6. Stage 4 Audio & Delivery Mastering

- High-pass voiceover at `80 Hz` to remove sub-rumble.
- Mix SFX / ambient stems beneath voiceover (`-18 dB` typical SFX bed relative to VO, never masking consonants).
- Two-pass EBU R128 loudness normalization (`loudnorm=I=-14:TP=-1.5:LRA=11`) to **`-14.0 LUFS`** integrated, `48 kHz` stereo.
- Master container: `MP4` (`libx264`, `yuv420p`, `60 fps`, `crf 16–18`, `bt709`, `AAC 256k`, `+faststart`) or optional ProRes 422 HQ `.mov` (`pcm_s24le`) for DaVinci Resolve editing.
