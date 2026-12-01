# 3D Video Maker Skills

Agent skills for producing original, high-retention `1080×1920` `60fps` **3D + 3Blue1Brown-style educational explainer Shorts** using **Three.js** (with CC0 PBR environments, realistic outdoor/studio lighting, and articulated human scale) or **Blender / Manim**, **topic-matched WebAudio procedural SFX**, **single-source Stage 3 SVG/math overlays & kinetic captions**, and **FFmpeg** loudness-normalized mastering (`-14.0 LUFS`).

Every run uses a **non-deterministic Creative Divergence Engine**—brainstorming multiple fresh concepts, rotating storytelling archetypes, hook styles, bespoke color stories, camera grammar, and soundscapes, and logging history to `creative_history.json`—while keeping frame capture (`renderAtTime(t)`) frame-accurate and seekable for crisp `60fps` video.

To keep token usage low without sacrificing visual polish, `/3d-explainer-video` uses a **1 Main Agent + 1 Disposable Visual Critic Subagent** architecture: one main agent holds the entire creative & coding thread end-to-end without loading PNGs into its context, while a lightweight Visual Critic subagent inspects **only 4 high-signal frames** after the automated linter passes and returns a concise fix list.

## What's Included

| Folder | Skill | Purpose |
| :--- | :--- | :--- |
| [`3d-explainer-video/`](./3d-explainer-video/SKILL.md) | `/3d-explainer-video` | End-to-end 4-stage pipeline for a single original 3D explainer Short (creative divergence & deduplication → high-retention script & beat sheet → CC0 PBR 3D scene + procedural SFX → Stage 3 SVG/math overlays & kinetic captions → voiceover sync & final MP4 master). |
| [`video-swarm/`](./video-swarm/SKILL.md) | `/video-swarm` | Multi-agent `/swarm` orchestrator that wraps `3d-explainer-video` to non-deterministically ideate, build, render, and verify `N` genuinely distinct Shorts in parallel, then syncs your voiceovers and outputs custom thumbnails, titles, and descriptions. |

## Prerequisites

- **Node.js** (v18+) & **npm**
- **FFmpeg** & **ffprobe** (on `PATH`, e.g. `/opt/homebrew/bin` on macOS)
- **Playwright / Chromium** (used by `capture_threejs.mjs` and `render_stage3.mjs` for frame-accurate capture)
- **Python 3** (used by `fetch_youtube_rss.py` for optional channel RSS deduplication)
- *(Optional)* **Blender** (for Geometry Nodes) or **Manim** (for `ThreeDScene` / hybrid math scenes)

## Setup

1. **Clone this repository** (or copy the two skill folders into your project's `.agents/skills/` directory):
   ```bash
   git clone <your-repo-url>
   mkdir -p /path/to/your-workspace/.agents/skills
   cp -r 3d-video-maker/3d-explainer-video /path/to/your-workspace/.agents/skills/
   cp -r 3d-video-maker/video-swarm /path/to/your-workspace/.agents/skills/
   ```

2. **Install Remotion & capture dependencies** (inside `.agents/skills/3d-explainer-video/resources/remotion` and your workspace as needed):
   ```bash
   cd /path/to/your-workspace/.agents/skills/3d-explainer-video/resources/remotion
   npm install
   ```

## Customizing for Your Brand

These skills are intentionally **brand-free and universally applicable**. Before generating your first video, tell your agent your preferences—for example:

> *"Use `/3d-explainer-video` (or `/video-swarm`). Before starting, ask me for my brand/channel name, my YouTube `@handle` (for topic deduplication), and any preferred subject areas or style notes."*

- **YouTube RSS & Creative-History Deduplication:** On first run, the agent can save your `@handle` or `UC...` Channel ID to `.agents/skills/video-swarm/youtube_channel.json` via `fetch_youtube_rss.py`, and tracks every generated Short's topic, narrative archetype, lighting mood, color story, and SFX palette in `./creative_history.json` so consecutive videos always feel fresh.
- **Bespoke Visual Direction:** Rather than locking every video into one dark-mode palette, the skills default to realistic sunlit/golden-hour/overcast outdoor environments for physical real-world topics (reserving dark studio lighting for microscopic, subatomic, or pure-software subjects) and choose a subject-matched color story per video.

## Usage

### Single Video (`/3d-explainer-video`)
1. **Prompt with a topic—or ask for a completely fresh idea:**
   > *"Use `/3d-explainer-video` to invent a fresh Short about everyday engineering."*
2. The agent runs the Creative Divergence & Deduplication Gate, writes `beat_sheet.json` and `script.txt` (with supported inline TTS expression tags), caches CC0 PBR assets, builds the Three.js 3B1B scene + topic-matched procedural SFX stem, runs multi-frame `--check` + Stage 3 visual/contrast/motion linting, and performs a Director's Self-Critique before presenting the preview.
3. **Provide your voiceover** (`.wav`, `.mp3`, or `.m4a`). The agent syncs the 3D animation, Stage 3 overlays, and SFX to your exact spoken timing and masters `master_short.mp4` (`1080×1920`, `60fps`, `-14.0 LUFS`).

### Batch Mode (`/video-swarm`)
1. **Prompt with a count and optional theme:**
   > *"Use `/video-swarm` to create 3 completely different Shorts about everyday physics."*
2. `@ideator` brainstorms `>= 2N` candidates across orthogonal domains, picks `N` maximally distinct concepts with unique story archetypes, color stories, lighting moods, and soundscapes, and `@worker-1`..`@worker-N` build and verify previews in parallel inside isolated `./work/video-[i]/` folders.
3. Once `@verifier` passes the Director's Visual Audit, send your voiceover clips for each video. The swarm syncs, masters, and outputs final MP4s, custom thumbnails, and ready-to-upload titles & descriptions in `./output/`.
