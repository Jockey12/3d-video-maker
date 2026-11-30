#!/usr/bin/env node
/**
 * render_stage3.mjs — Stage 3 Remotion Kinetic Typography & HUD Compositor.
 *
 * Uses @remotion/bundler + @remotion/renderer when Remotion is installed, or falls back
 * to a deterministic Playwright transparent-RGBA overlay + FFmpeg compositor matching
 * the exact Stage 3 specification (y = 1420px, #38BDF8 active highlight, critically
 * damped spring damping=200, technical HUD callout badges, and 3px top progress bar).
 *
 * Usage:
 *   node render_stage3.mjs --video <base_3d.mp4> --beats <beat_sheet.json> --words <word_timings.json>
 *                         [--out remotion_comp.mp4] [--fps 60] [--crf 16] [--check]
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPlaywright, resolveBin } from "./_lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REMOTION_TEMPLATE_DIR = path.resolve(__dirname, "..", "resources", "remotion");

function printHelp() {
  console.log(`Usage: node render_stage3.mjs --video <path> --beats <beat_sheet.json> --words <word_timings.json> [options]

Options:
  --video <path>       Stage 2 base 3D video (1080x1920)
  --beats <path>       Synced Stage 1 beat_sheet.json
  --words <path>       Synced word_timings.json from sync_voiceover.mjs
  --out <path>         Output MP4 path (default: <video_dir>/remotion_comp.mp4)
  --fps <n>            Frame rate (default: 60)
  --crf <n>            x264 CRF quality (default: 16)
  --check              Export 3 Stage 3 composited keyframe PNGs into checks/ instead of full MP4
  --checks-dir <dir>   Output directory for --check PNGs
  --force-fallback     Use Playwright + FFmpeg compositor even if Remotion is installed
  -h, --help           Show help`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    video: null,
    beats: null,
    words: null,
    out: null,
    fps: 60,
    crf: 16,
    check: false,
    checksDir: null,
    forceFallback: false
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--video" && args[i + 1]) opts.video = path.resolve(args[++i]);
    else if (a === "--beats" && args[i + 1]) opts.beats = path.resolve(args[++i]);
    else if (a === "--words" && args[i + 1]) opts.words = path.resolve(args[++i]);
    else if (a === "--out" && args[i + 1]) opts.out = path.resolve(args[++i]);
    else if (a === "--fps" && args[i + 1]) opts.fps = Number(args[++i]);
    else if (a === "--crf" && args[i + 1]) opts.crf = Number(args[++i]);
    else if (a === "--check") opts.check = true;
    else if (a === "--checks-dir" && args[i + 1]) opts.checksDir = path.resolve(args[++i]);
    else if (a === "--force-fallback") opts.forceFallback = true;
    else throw new Error(`Unknown or incomplete argument: ${a}`);
  }
  if (!opts.video || !opts.beats || !opts.words) {
    printHelp();
    process.exit(1);
  }
  for (const [label, file] of [["--video", opts.video], ["--beats", opts.beats], ["--words", opts.words]]) {
    if (!fs.existsSync(file)) throw new Error(`${label} file not found: ${file}`);
  }
  const dir = path.dirname(opts.video);
  opts.out = opts.out || path.join(dir, "remotion_comp.mp4");
  opts.checksDir = opts.checksDir || path.join(dir, "checks_stage3");
  return opts;
}

function findRemotionNodeModules(searchDirs) {
  for (const dir of searchDirs) {
    const nm = path.join(dir, "node_modules");
    if (
      fs.existsSync(path.join(nm, "remotion", "package.json")) &&
      fs.existsSync(path.join(nm, "@remotion", "bundler", "package.json")) &&
      fs.existsSync(path.join(nm, "@remotion", "renderer", "package.json"))
    ) {
      return nm;
    }
  }
  return null;
}

async function renderWithRemotion(remotionNm, opts, beatSheet, wordTimings) {
  const { bundle } = await import(pathToFileURL(path.join(remotionNm, "@remotion", "bundler", "dist", "index.js")).href);
  const { selectComposition, renderMedia, renderStill } = await import(
    pathToFileURL(path.join(remotionNm, "@remotion", "renderer", "dist", "index.js")).href
  );

  // Serve base video over local HTTP so OffthreadVideo loads cleanly
  const videoDir = path.dirname(opts.video);
  const videoName = path.basename(opts.video);
  const server = http.createServer((req, res) => {
    const stat = fs.statSync(opts.video);
    const range = req.headers.range;
    if (range) {
      const [sStr, eStr] = range.replace(/bytes=/, "").split("-");
      const start = Number(sStr);
      const end = eStr ? Number(eStr) : stat.size - 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": "video/mp4"
      });
      fs.createReadStream(opts.video, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { "Content-Length": stat.size, "Content-Type": "video/mp4" });
      fs.createReadStream(opts.video).pipe(res);
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();

  try {
    const entry = path.join(REMOTION_TEMPLATE_DIR, "src", "index.ts");
    const bundled = await bundle({ entryPoint: entry });
    const inputProps = {
      videoSrc: `http://127.0.0.1:${port}/${encodeURIComponent(videoName)}`,
      topic: beatSheet.topic || "EXPLAINER",
      totalDurationSec: Number(beatSheet.total_duration_sec),
      words: wordTimings.words || [],
      hudBadges: wordTimings.hud_badges || [],
      beats: beatSheet.beats || []
    };
    const comp = await selectComposition({ serveUrl: bundled, id: "WaitWhyShort", inputProps });

    if (opts.check) {
      fs.mkdirSync(opts.checksDir, { recursive: true });
      const frames = [
        Math.round(Math.min(1.2, comp.durationInFrames / opts.fps * 0.15) * opts.fps),
        Math.round(comp.durationInFrames * 0.5),
        Math.max(0, comp.durationInFrames - Math.round(1.5 * opts.fps))
      ];
      for (let i = 0; i < frames.length; i++) {
        const outPng = path.join(opts.checksDir, `stage3_check_${i}.png`);
        await renderStill({ composition: comp, serveUrl: bundled, output: outPng, frame: frames[i], inputProps });
        console.log(`  frame ${frames[i]} -> ${path.basename(outPng)}`);
      }
    } else {
      fs.mkdirSync(path.dirname(opts.out), { recursive: true });
      await renderMedia({
        composition: comp,
        serveUrl: bundled,
        codec: "h264",
        pixelFormat: "yuv420p",
        outputLocation: opts.out,
        inputProps
      });
      console.log(`Done (Remotion): ${opts.out}`);
    }
  } finally {
    server.close();
  }
}

function buildOverlayHtml(payload) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body {
    margin: 0; padding: 0;
    width: 1080px; height: 1920px;
    background: transparent;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif;
  }
  #root { position: relative; width: 1080px; height: 1920px; }
  .progress-track {
    position: absolute; top: 0; left: 0; width: 1080px; height: 3px;
    background: rgba(148, 163, 184, 0.2);
  }
  .progress-fill {
    height: 3px; width: 0%;
    background: #38BDF8;
    box-shadow: 0 0 10px rgba(56, 189, 248, 0.7);
  }
  .hud-badge {
    position: absolute;
    padding: 8px 22px; border-radius: 999px;
    background: rgba(10, 15, 28, 0.86);
    font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    font-size: 21px; font-weight: 700; letter-spacing: 0.06em;
    white-space: nowrap;
  }
  .cap-wrap {
    position: absolute; top: 1420px; left: 50%; width: 920px;
    display: flex; flex-direction: column; align-items: center; gap: 10px;
  }
  .beat-chip {
    padding: 4px 16px; border-radius: 999px;
    background: rgba(15, 23, 42, 0.86);
    border: 1px solid rgba(56, 189, 248, 0.55);
    color: #7DD3FC;
    font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    font-size: 18px; font-weight: 700; letter-spacing: 0.08em;
  }
  .cap-box {
    display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
    gap: 8px 14px; padding: 20px 30px; border-radius: 24px;
    background: rgba(9, 13, 24, 0.86);
    border: 1.5px solid rgba(148, 163, 184, 0.24);
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.55);
  }
  .word {
    font-size: 48px; font-weight: 800; line-height: 1.2; letter-spacing: -0.01em;
    display: inline-block;
  }
</style>
</head>
<body>
<div id="root">
  <div class="progress-track"><div class="progress-fill" id="progress"></div></div>
  <div id="badges"></div>
  <div class="cap-wrap" id="capWrap" style="display:none">
    <div class="beat-chip" id="beatChip"></div>
    <div class="cap-box" id="capBox"></div>
  </div>
</div>
<script>
const DATA = ${JSON.stringify(payload)};

// Critically damped spring curve matching Remotion damping=200 over durationFrames
function critDampedSpring(frameOffset, durationFrames = 14) {
  if (frameOffset <= 0) return 0;
  if (frameOffset >= durationFrames) return 1;
  const u = frameOffset / durationFrames;
  // Critical damping profile x(u) = 1 - (1 + a*u)*e^(-a*u) normalized cleanly to [0,1]
  const a = 6.5;
  const raw = 1 - (1 + a * u) * Math.exp(-a * u);
  const norm = 1 - (1 + a) * Math.exp(-a);
  return Math.max(0, Math.min(1, raw / norm));
}

function groupPhrases(words, maxWords = 6) {
  const out = [];
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    out.push({ words: buf, startSec: buf[0].start_sec, endSec: buf[buf.length - 1].end_sec });
    buf = [];
  };
  for (const w of words) {
    const prev = buf[buf.length - 1];
    if (prev && prev.beat_id !== w.beat_id) flush();
    buf.push(w);
    if (buf.length >= maxWords || /[.!?\\u2014]$/.test(w.word)) flush();
  }
  flush();
  return out;
}

const PHRASES = groupPhrases(DATA.words || [], 6);
const FPS = DATA.fps || 60;
const TOTAL_FRAMES = Math.max(1, Math.ceil(DATA.totalDurationSec * FPS));

window.renderOverlayAtFrame = (frame) => {
  const t = frame / FPS;
  const pct = Math.max(0, Math.min(100, (frame / Math.max(1, TOTAL_FRAMES - 1)) * 100));
  document.getElementById("progress").style.width = pct.toFixed(3) + "%";

  // Badges
  const badgesEl = document.getElementById("badges");
  badgesEl.innerHTML = "";
  for (const b of (DATA.hudBadges || [])) {
    if (t < b.start_sec || t >= b.end_sec) continue;
    const enterF = Math.round(b.start_sec * FPS);
    const exitF = Math.round(b.end_sec * FPS);
    const spr = critDampedSpring(frame - enterF, 14);
    const fadeOut = frame >= exitF - 8 ? Math.max(0, (exitF - frame) / 8) : 1;
    const accent = b.tone === "red" ? "#FF4D5A" : b.tone === "mint" ? "#34D399" : b.tone === "cyan" ? "#38BDF8" : "rgba(148,163,184,0.45)";
    const div = document.createElement("div");
    div.className = "hud-badge";
    div.textContent = b.text;
    div.style.left = (b.x ?? 540) + "px";
    div.style.top = (b.y ?? 154) + "px";
    div.style.border = "1.5px solid " + accent;
    div.style.color = b.tone === "cyan" ? "#7DD3FC" : "#F8FAFC";
    div.style.opacity = (spr * fadeOut).toFixed(3);
    div.style.transform = "translate(-50%, -50%) translateY(" + ((1 - spr) * 10).toFixed(2) + "px) scale(" + (0.95 + 0.05 * spr).toFixed(3) + ")";
    badgesEl.appendChild(div);
  }

  // Active phrase
  let activePhrase = null;
  for (let i = 0; i < PHRASES.length; i++) {
    const p = PHRASES[i];
    const nextStart = i + 1 < PHRASES.length ? PHRASES[i + 1].startSec : DATA.totalDurationSec + 0.5;
    const tailHold = Math.min(p.endSec + 0.22, nextStart);
    if (t >= p.startSec - 0.04 && t < tailHold) { activePhrase = p; break; }
  }

  const capWrap = document.getElementById("capWrap");
  if (!activePhrase) {
    capWrap.style.display = "none";
    return;
  }
  capWrap.style.display = "flex";
  const phraseSpr = critDampedSpring(frame - Math.round(activePhrase.startSec * FPS), 14);
  capWrap.style.opacity = phraseSpr.toFixed(3);
  capWrap.style.transform = "translate(-50%, -50%) translateY(" + ((1 - phraseSpr) * 12).toFixed(2) + "px)";

  const activeBeat = (DATA.beats || []).find((b) => t >= b.start_sec && t < b.end_sec) || (DATA.beats || []).slice(-1)[0];
  const beatChip = document.getElementById("beatChip");
  if (activeBeat && activeBeat.label) {
    beatChip.style.display = "block";
    beatChip.textContent = String(activeBeat.label).toUpperCase();
  } else {
    beatChip.style.display = "none";
  }

  const capBox = document.getElementById("capBox");
  capBox.innerHTML = "";
  for (const w of activePhrase.words) {
    const wSpr = critDampedSpring(frame - Math.round(w.start_sec * FPS), 10);
    const isActive = t >= w.start_sec && t < w.end_sec;
    const isSpoken = t >= w.end_sec;
    const span = document.createElement("span");
    span.className = "word";
    span.textContent = w.word;
    span.style.color = isActive ? "#38BDF8" : isSpoken ? "#F8FAFC" : w.highlight ? "#E0F2FE" : "rgba(248, 250, 252, 0.72)";
    span.style.transform = "scale(" + (isActive ? 1 + 0.08 * wSpr : 1).toFixed(3) + ")";
    span.style.textShadow = isActive ? "0 0 18px rgba(56, 189, 248, 0.55)" : "0 2px 8px rgba(0,0,0,0.65)";
    capBox.appendChild(span);
  }
};
window.renderOverlayAtFrame(0);
</script>
</body>
</html>`;
}

async function renderWithFallback(opts, beatSheet, wordTimings) {
  const ffmpegBin = resolveBin("ffmpeg");
  const { chromium } = await loadPlaywright([path.dirname(opts.video), process.cwd(), __dirname]);
  const totalDurationSec = Number(beatSheet.total_duration_sec);
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * opts.fps));

  const html = buildOverlayHtml({
    topic: beatSheet.topic || "EXPLAINER",
    totalDurationSec,
    fps: opts.fps,
    words: wordTimings.words || [],
    hudBadges: wordTimings.hud_badges || [],
    beats: beatSheet.beats || []
  });

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load" });

    if (opts.check) {
      fs.mkdirSync(opts.checksDir, { recursive: true });
      const checkTimes = [
        Math.min(1.2, totalDurationSec * 0.15),
        totalDurationSec * 0.5,
        Math.max(0, totalDurationSec - 1.5)
      ];
      for (let i = 0; i < checkTimes.length; i++) {
        const frame = Math.min(totalFrames - 1, Math.round(checkTimes[i] * opts.fps));
        await page.evaluate((f) => window.renderOverlayAtFrame(f), frame);
        const overlayPng = path.join(opts.checksDir, `_overlay_${i}.png`);
        const outPng = path.join(opts.checksDir, `stage3_check_${i}.png`);
        await page.screenshot({ path: overlayPng, type: "png", omitBackground: true });
        execFileSync(ffmpegBin, [
          "-y", "-hide_banner", "-loglevel", "error",
          "-ss", checkTimes[i].toFixed(3), "-i", opts.video, "-i", overlayPng,
          "-filter_complex", "[0:v][1:v]overlay=0:0[v]", "-map", "[v]",
          "-frames:v", "1", "-update", "1", outPng
        ]);
        fs.unlinkSync(overlayPng);
        console.log(`  t=${checkTimes[i].toFixed(2)}s -> ${path.basename(outPng)}`);
      }
      return;
    }

    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    console.log(`Compositing ${totalFrames} Stage 3 overlay frames @ ${opts.fps} fps -> ${opts.out}`);

    const ffArgs = [
      "-y", "-hide_banner",
      "-i", opts.video,
      "-f", "image2pipe", "-vcodec", "png", "-r", String(opts.fps), "-i", "pipe:0",
      "-filter_complex", `[0:v]fps=${opts.fps}[base];[base][1:v]overlay=0:0:shortest=1,format=yuv420p[v]`,
      "-map", "[v]", "-map", "0:a?",
      "-c:v", "libx264", "-crf", String(opts.crf), "-pix_fmt", "yuv420p", "-r", String(opts.fps),
      "-c:a", "copy", "-movflags", "+faststart",
      opts.out
    ];

    const ffmpeg = spawn(ffmpegBin, ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
    let ffErr = "";
    ffmpeg.stderr.on("data", (d) => { ffErr += d.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ffmpeg.on("error", reject);
      ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg failed (${code})\n${ffErr}`))));
    });

    for (let f = 0; f < totalFrames; f++) {
      await page.evaluate((frameIdx) => window.renderOverlayAtFrame(frameIdx), f);
      const png = await page.screenshot({ type: "png", omitBackground: true });
      if (!ffmpeg.stdin.write(png)) await once(ffmpeg.stdin, "drain");
      if (f % opts.fps === 0 || f === totalFrames - 1) {
        const pct = (((f + 1) / totalFrames) * 100).toFixed(1);
        process.stdout.write(`\rStage 3 frame ${f + 1}/${totalFrames} (${pct}%)`);
      }
    }
    process.stdout.write("\nFinalizing Stage 3 MP4...\n");
    ffmpeg.stdin.end();
    await ffDone;
    console.log(`Done! Saved Stage 3 composite: ${opts.out}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  const beatSheet = JSON.parse(fs.readFileSync(opts.beats, "utf-8"));
  const wordTimings = JSON.parse(fs.readFileSync(opts.words, "utf-8"));

  const remotionNm = opts.forceFallback
    ? null
    : findRemotionNodeModules([
        REMOTION_TEMPLATE_DIR,
        path.dirname(opts.video),
        process.cwd(),
        path.resolve(__dirname, "..", "..", "..", "..")
      ]);

  if (remotionNm) {
    console.log(`Using Remotion renderer from ${remotionNm}`);
    await renderWithRemotion(remotionNm, opts, beatSheet, wordTimings);
  } else {
    console.log(
      `Remotion not installed in ${REMOTION_TEMPLATE_DIR}; using deterministic Playwright spring-math overlay compositor (run 'npm install' in resources/remotion to use native @remotion/renderer).`
    );
    await renderWithFallback(opts, beatSheet, wordTimings);
  }
}

main().catch((err) => {
  console.error(err?.stack || err?.message || err);
  process.exit(1);
});
