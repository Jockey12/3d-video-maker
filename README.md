# 3D Video Maker Skills

Agent skills for producing deterministic, `1080×1920` `60fps` dark-mode 3D explainer Shorts using **Three.js** (or Blender), **WebAudio procedural SFX**, **Remotion** kinetic captions/HUD, and **FFmpeg** loudness-normalized mastering (`-14.0 LUFS`).

## What's Included

| Folder | Skill | Purpose |
| :--- | :--- | :--- |
| [`3d-explainer-video/`](./3d-explainer-video/SKILL.md) | `/3d-explainer-video` | End-to-end 4-stage pipeline for a single 3D explainer Short (script & beat sheet → deterministic 3D scene + SFX → Remotion captions & HUD → voiceover sync & final MP4 master). |
| [`video-swarm/`](./video-swarm/SKILL.md) | `/video-swarm` | Multi-agent `/swarm` orchestrator that wraps `3d-explainer-video` to ideate, build, render, and verify `N` distinct Shorts in parallel, then syncs your voiceovers and outputs thumbnails, titles, and descriptions. |

---

## Prerequisites

- **Node.js** (v18+) & **npm**
- **FFmpeg** & **ffprobe** (on `PATH`)
- **Playwright / Chromium** (used by `capture_threejs.mjs` for deterministic frame capture)
- **Python 3** (used by `fetch_youtube_rss.py` for optional channel RSS deduplication)
- *(Optional)* **Blender** (if using Geometry Nodes instead of Three.js)

---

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

---

## Customizing for Your Brand

These skills are intentionally **brand-free and universally applicable**. Before generating your first video, tell your agent to ask you for your channel/brand details—for example:

> *"Use `/3d-explainer-video` (or `/video-swarm`). Before starting, ask me for my brand/channel name, my YouTube `@handle` (for topic deduplication), and any custom color or style preferences."*

- **YouTube RSS Deduplication (`video-swarm`):** On first run, the agent can save your `@handle` or `UC...` Channel ID to `.agents/skills/video-swarm/youtube_channel.json` via `fetch_youtube_rss.py` so new batches never repeat topics you have already published.
- **Visual Style & Captions:** Default styling uses a dark-mode studio palette (`#070A12` background, `#38BDF8` accent, `1080×1320` center safe zone, captions at `y = 1420px`). Ask your agent to adjust colors, fonts, or HUD badges to match your brand.

---

## Usage

### Single Video (`/3d-explainer-video`)
1. **Prompt with a topic:**
   > *"Use `/3d-explainer-video` to make a Short explaining how noise-canceling headphones work."*
2. The agent writes `beat_sheet.json`, generates `script.txt` (with inline TTS expression tags), builds the deterministic Three.js scene + procedural SFX stem, and runs `--check` keyframe verification.
3. **Provide your voiceover** (`.wav`, `.mp3`, or `.m4a`). The agent syncs the 3D animation and SFX to your exact spoken timing, composites Remotion word-level captions & HUD badges, and masters `master_short.mp4` (`1080×1920`, `60fps`, `-14.0 LUFS`).

### Batch Mode (`/video-swarm`)
1. **Prompt with a count and theme:**
   > *"Use `/video-swarm` to create 3 Shorts about everyday physics."*
2. An `@ideator` agent generates `N` distinct concepts (avoiding duplicates), and `@worker-1`..`@worker-N` build and render base videos in parallel inside isolated `./work/video-[i]/` folders.
3. Once verified, send your voiceover clips for each video. The swarm syncs, masters, and outputs final MP4s, custom thumbnails, and ready-to-upload titles & descriptions in `./output/`.
