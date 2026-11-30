#!/usr/bin/env node
/**
 * capture_threejs.mjs — Deterministic Playwright + FFmpeg frame capture for Three.js Shorts.
 *
 * Exposes a local HTTP server for ES modules/importmaps and invokes:
 *   window.renderAtTime(t)  (with fallback to legacy window.renderFrame(frame))
 *   window.TOTAL_DURATION   (with fallback to legacy TOTAL_SECONDS / TOTAL_FRAMES)
 *
 * Usage:
 *   node capture_threejs.mjs [entry.html] [--check] [--times t1,t2,t3] [--all-beats]
 *                            [--out base_3d.mp4] [--fps 60] [--width 1080] [--height 1920]
 *                            [--crf 18] [--audio vo.wav] [--checks-dir ./checks] [--swiftshader]
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import {
  MIME_TYPES,
  findNearestNodePackage,
  loadPlaywright,
  mountVirtualRoute,
  resolveBin,
  resolveMountedAsset
} from "./_lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function printHelp() {
  console.log(`Usage: node capture_threejs.mjs [entry.html] [options]

Options:
  --out <path>         Output MP4 path (default: <entry_dir>/base_3d.mp4)
  --fps <n>            Frames per second (default: 60)
  --width <n>          Viewport width in px (default: 1080)
  --height <n>         Viewport height in px (default: 1920)
  --crf <n>            x264 CRF quality (default: 18)
  --audio <path>       Optional audio file to mux during capture
  --sfx-out <path>     Extract procedural WebAudio WAV from window.renderSfxWav()
  --sfx-only           Only extract --sfx-out WAV (skip PNG snapshots and MP4 capture)
  --check              Capture keyframe snapshots (2-3 keyframes by default) into checks/
  --all-beats          With --check, capture midpoint of every beat in BEATS/SEGMENTS
  --times <t1,t2,...>  Comma-separated timestamps (sec) for snapshot capture (implies --check)
  --checks-dir <dir>   Output directory for --check PNGs (default: <entry_dir>/checks)
  --root <dir>         HTTP server root directory (default: <entry_dir>)
  --swiftshader        Force SwiftShader WebGL software rasterizer
  -h, --help           Show this help message`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    entry: null,
    out: null,
    fps: 60,
    width: 1080,
    height: 1920,
    crf: 18,
    audio: null,
    sfxOut: null,
    sfxOnly: false,
    check: false,
    allBeats: false,
    times: null,
    checksDir: null,
    root: null,
    swiftshader: process.env.SWIFTSHADER === "1"
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--out" && args[i + 1]) {
      opts.out = path.resolve(args[++i]);
    } else if (a === "--fps" && args[i + 1]) {
      opts.fps = Number(args[++i]);
    } else if (a === "--width" && args[i + 1]) {
      opts.width = Number(args[++i]);
    } else if (a === "--height" && args[i + 1]) {
      opts.height = Number(args[++i]);
    } else if (a === "--crf" && args[i + 1]) {
      opts.crf = Number(args[++i]);
    } else if (a === "--audio" && args[i + 1]) {
      opts.audio = path.resolve(args[++i]);
    } else if (a === "--sfx-out" && args[i + 1]) {
      opts.sfxOut = path.resolve(args[++i]);
    } else if (a === "--sfx-only") {
      opts.sfxOnly = true;
    } else if (a === "--check") {
      opts.check = true;
    } else if (a === "--all-beats") {
      opts.allBeats = true;
      opts.check = true;
    } else if (a === "--times" && args[i + 1]) {
      opts.times = args[++i]
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);
      if (opts.times.length === 0) throw new Error("--times must contain valid non-negative numbers.");
      opts.check = true;
    } else if (a === "--checks-dir" && args[i + 1]) {
      opts.checksDir = path.resolve(args[++i]);
    } else if (a === "--root" && args[i + 1]) {
      opts.root = path.resolve(args[++i]);
    } else if (a === "--swiftshader") {
      opts.swiftshader = true;
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown option: ${a}`);
    } else if (!opts.entry) {
      opts.entry = path.resolve(a);
    } else {
      throw new Error(`Unexpected positional argument: ${a}`);
    }
  }

  opts.entry = opts.entry || path.resolve(process.cwd(), "index.html");
  if (!fs.existsSync(opts.entry)) {
    throw new Error(`Entry HTML not found: ${opts.entry}`);
  }
  const entryDir = path.dirname(opts.entry);
  opts.root = opts.root || entryDir;
  opts.out = opts.out || path.join(entryDir, "base_3d.mp4");
  opts.checksDir = opts.checksDir || path.join(entryDir, "checks");
  if (opts.sfxOnly && !opts.sfxOut) {
    opts.sfxOut = path.join(entryDir, "sfx_stem.wav");
  }

  if (!Number.isFinite(opts.fps) || opts.fps <= 0) throw new Error("--fps must be positive.");
  if (!Number.isFinite(opts.width) || opts.width <= 0) throw new Error("--width must be positive.");
  if (!Number.isFinite(opts.height) || opts.height <= 0) throw new Error("--height must be positive.");
  if (opts.audio && !fs.existsSync(opts.audio)) {
    throw new Error(`Audio file not found: ${opts.audio}`);
  }
  return opts;
}

function startStaticServer(rootDir, extraMounts = {}) {
  const server = http.createServer((req, res) => {
    const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
    const filePath = resolveMountedAsset(rootDir, cleanUrl, extraMounts);
    if (!filePath) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function buildCheckPlan(meta, opts) {
  const dur = meta.totalDuration;
  if (opts.times) {
    return opts.times.map((t, idx) => ({
      time: Math.max(0, Math.min(dur, t)),
      tag: `check_${idx}_t${t.toFixed(2)}s`,
      beat_id: null,
      layout_archetype: null
    }));
  }

  const beats = Array.isArray(meta.beats) ? meta.beats : [];
  if (beats.length > 0) {
    const safeLabel = (b, idx) =>
      String(b.label || `beat_${idx}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "frame";

    if (!opts.allBeats && beats.length > 3) {
      const pickIdxs = [0, Math.floor(beats.length / 2), beats.length - 1];
      const out = pickIdxs.map((bi) => {
        const b = beats[bi];
        const s = Number(b.start_sec ?? b.start ?? 0);
        const e = Number(b.end_sec ?? b.end ?? dur);
        return {
          time: Math.max(0, Math.min(dur, (s + e) * 0.5)),
          tag: `beat_${bi}_${safeLabel(b, bi)}`,
          kind: "midpoint",
          delta_pair_id: null,
          beat_id: b.id ?? bi,
          layout_archetype: b.layout_archetype || null
        };
      });
      const midT = out[1].time;
      out[1].delta_pair_id = "pair_mid";
      out[1].kind = "delta_a";
      out.splice(2, 0, {
        time: Math.max(0, Math.min(dur, midT + 0.25)),
        tag: `motion_delta_mid_b`,
        kind: "delta_b",
        delta_pair_id: "pair_mid",
        beat_id: out[1].beat_id,
        layout_archetype: out[1].layout_archetype
      });
      return out;
    }

    const plan = [];
    for (let idx = 0; idx < beats.length; idx++) {
      const b = beats[idx];
      const s = Number(b.start_sec ?? b.start ?? 0);
      const e = Number(b.end_sec ?? b.end ?? dur);
      const beatDur = Math.max(0.05, e - s);
      const lbl = safeLabel(b, idx);
      const beatId = b.id ?? idx;
      const arch = b.layout_archetype || null;

      const rawCandidates = [
        {
          time: Math.min(e - 0.04, s + Math.min(0.12, beatDur * 0.15)),
          tag: `beat_${idx}_01_open_${lbl}`,
          kind: "opening",
          priority: 2
        }
      ];

      const scList = Array.isArray(b.scene_action?.state_changes) ? b.scene_action.state_changes : [];
      scList.forEach((sc, k) => {
        const atSec = Number(sc?.at_sec);
        if (Number.isFinite(atSec)) {
          rawCandidates.push({
            time: Math.max(s + 0.04, Math.min(e - 0.04, atSec + 0.15)),
            tag: `beat_${idx}_02_sc${k}_${lbl}`,
            kind: "state_peak",
            priority: 3
          });
        }
      });

      rawCandidates.push({
        time: (s + e) * 0.5,
        tag: `beat_${idx}_03_mid_${lbl}`,
        kind: "midpoint",
        priority: 4
      });

      rawCandidates.push({
        time: Math.max(s + 0.04, e - Math.min(0.12, beatDur * 0.15)),
        tag: `beat_${idx}_04_exit_${lbl}`,
        kind: "exit",
        priority: 1
      });

      // Deduplicate points closer than 0.09s inside the same beat, keeping highest priority
      const deduped = [];
      for (const c of rawCandidates) {
        const tClamped = Number(Math.max(0, Math.min(dur, c.time)).toFixed(3));
        const nearIdx = deduped.findIndex((x) => Math.abs(x.time - tClamped) < 0.09);
        if (nearIdx === -1) {
          deduped.push({ ...c, time: tClamped, delta_pair_id: null, beat_id: beatId, layout_archetype: arch });
        } else if (c.priority > deduped[nearIdx].priority) {
          deduped[nearIdx] = { ...c, time: tClamped, delta_pair_id: null, beat_id: beatId, layout_archetype: arch };
        }
      }
      deduped.sort((a, b2) => a.time - b2.time);
      plan.push(...deduped);
    }

    // Add explicit +0.25s temporal motion delta pairs (hook + mid-video)
    const addDeltaPair = (beatIdx, pairId) => {
      const b = beats[Math.max(0, Math.min(beats.length - 1, beatIdx))];
      const s = Number(b.start_sec ?? b.start ?? 0);
      const e = Number(b.end_sec ?? b.end ?? dur);
      const baseT = Math.max(0, Math.min(dur - 0.26, s + Math.min(0.45, (e - s) * 0.35)));
      const nextT = Math.min(dur, baseT + 0.25);
      plan.push(
        {
          time: Number(baseT.toFixed(3)),
          tag: `motion_delta_${pairId}_a`,
          kind: "delta_a",
          delta_pair_id: pairId,
          beat_id: b.id ?? beatIdx,
          layout_archetype: b.layout_archetype || null
        },
        {
          time: Number(nextT.toFixed(3)),
          tag: `motion_delta_${pairId}_b`,
          kind: "delta_b",
          delta_pair_id: pairId,
          beat_id: b.id ?? beatIdx,
          layout_archetype: b.layout_archetype || null
        }
      );
    };
    addDeltaPair(0, "hook");
    if (beats.length >= 2) addDeltaPair(Math.floor(beats.length / 2), "mid");

    plan.sort((a, b2) => a.time - b2.time);
    return plan;
  }

  // Default 3 representative keyframes: hook (<= 1.5s), middle, and late climax
  const samples = [
    Math.min(1.25, dur * 0.15),
    dur * 0.5,
    Math.max(0, dur - 2.0)
  ];
  return samples.map((t, idx) => ({
    time: Number(Math.max(0, Math.min(dur, t)).toFixed(3)),
    tag: `keyframe_${idx}`,
    beat_id: null,
    layout_archetype: null
  }));
}

async function main() {
  const opts = parseArgs(process.argv);
  const { chromium } = await loadPlaywright([path.dirname(opts.entry), process.cwd(), __dirname]);
  const ffmpegBin = opts.check || opts.sfxOnly ? null : resolveBin("ffmpeg");

  const skillAssetsDir = path.resolve(__dirname, "..", "assets");
  fs.mkdirSync(path.join(skillAssetsDir, "cc0_cache"), { recursive: true });

  const extraMounts = {
    "/__skill_resources__/": path.resolve(__dirname, "..", "resources"),
    "/__skill_assets__/": skillAssetsDir,
    "/__skill_vendor__/three/": findNearestNodePackage("three", [
      opts.root,
      path.dirname(opts.entry),
      process.cwd(),
      __dirname
    ])
  };

  const relEntry = path.relative(opts.root, opts.entry).split(path.sep).join("/");
  if (relEntry.startsWith("..")) {
    throw new Error(`Entry HTML (${opts.entry}) must live inside --root (${opts.root}).`);
  }

  let server = null;
  let pageUrl = null;
  try {
    server = await startStaticServer(opts.root, extraMounts);
    const { port } = server.address();
    pageUrl = `http://127.0.0.1:${port}/${relEntry}`;
  } catch {
    server = null;
  }

  const launchArgs = ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle"];
  if (opts.swiftshader) launchArgs.push("--use-angle=swiftshader");

  let browser;
  let ffmpeg;
  const cleanup = async () => {
    if (ffmpeg && !ffmpeg.killed) ffmpeg.kill("SIGTERM");
    if (browser) await browser.close().catch(() => {});
    if (server) server.close();
  };
  process.on("SIGINT", async () => {
    await cleanup();
    process.exit(130);
  });
  process.on("SIGTERM", async () => {
    await cleanup();
    process.exit(143);
  });

  try {
    browser = await chromium.launch({ headless: true, args: launchArgs });
    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1
    });
    const pageErrors = [];
    const externalRequests = [];

    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/|waitwhy\.local\/)/i, async (route) => {
      const reqUrl = route.request().url();
      externalRequests.push(reqUrl);
      console.error(`[ExternalNetworkBlocked] ${reqUrl}`);
      await route.abort("blockedbyclient");
    });

    const createWiredPage = async () => {
      const p = await context.newPage();
      p.on("pageerror", (err) => {
        pageErrors.push(err.message || String(err));
        console.error("[PageError]", err);
      });
      p.on("console", (msg) => {
        if (msg.type() === "error") console.error("[BrowserError]", msg.text());
      });
      p.on("response", (res) => {
        if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
          console.error(`[AssetHTTP${res.status()}] ${res.url()}`);
        }
      });
      return p;
    };

    let page = await createWiredPage();

    if (pageUrl) {
      try {
        await page.goto(pageUrl, { waitUntil: "networkidle", timeout: 45000 });
      } catch (err) {
        if (!String(err?.message || err).includes("ERR_ACCESS_DENIED")) throw err;
        await page.close().catch(() => {});
        page = await createWiredPage();
        await mountVirtualRoute(page, opts.root, extraMounts);
        await page.goto(`http://waitwhy.local/${relEntry}`, { waitUntil: "networkidle", timeout: 45000 });
      }
    } else {
      await mountVirtualRoute(page, opts.root, extraMounts);
      await page.goto(`http://waitwhy.local/${relEntry}`, { waitUntil: "networkidle", timeout: 45000 });
    }
    await page.waitForFunction(
      () =>
        (window.READY === true || window.READY === undefined) &&
        (typeof window.renderAtTime === "function" || typeof window.renderFrame === "function"),
      { timeout: 45000 }
    );

    const meta = await page.evaluate((fps) => {
      const hasRenderAtTime = typeof window.renderAtTime === "function";
      const hasRenderFrame = typeof window.renderFrame === "function";
      let totalDuration = Number(window.TOTAL_DURATION);
      if (!Number.isFinite(totalDuration) || totalDuration <= 0) {
        totalDuration = Number(window.TOTAL_SECONDS);
      }
      if (!Number.isFinite(totalDuration) || totalDuration <= 0) {
        const tf = Number(window.TOTAL_FRAMES);
        if (Number.isFinite(tf) && tf > 0) totalDuration = tf / fps;
      }
      const beats = Array.isArray(window.BEATS)
        ? window.BEATS
        : Array.isArray(window.SEGMENTS)
          ? window.SEGMENTS
          : [];
      return { hasRenderAtTime, hasRenderFrame, totalDuration, beats };
    }, opts.fps);

    if (!meta.hasRenderAtTime && !meta.hasRenderFrame) {
      throw new Error("Scene must expose window.renderAtTime(t) (or legacy window.renderFrame(frame)).");
    }
    if (!Number.isFinite(meta.totalDuration) || meta.totalDuration <= 0) {
      throw new Error("Scene must expose positive window.TOTAL_DURATION (in seconds).");
    }

    const renderStep = async (t) => {
      await page.evaluate(
        ({ timeSec, fps, useTime }) => {
          if (useTime) {
            window.renderAtTime(timeSec);
          } else {
            window.renderFrame(Math.round(timeSec * fps));
          }
        },
        { timeSec: t, fps: opts.fps, useTime: meta.hasRenderAtTime }
      );
    };

    if (opts.sfxOut) {
      const hasSfxFn = await page.evaluate(() => typeof window.renderSfxWav === "function");
      if (!hasSfxFn) {
        if (opts.sfxOnly) {
          throw new Error("Scene does not expose window.renderSfxWav() for --sfx-out extraction.");
        }
        console.warn("Warning: window.renderSfxWav() not exposed; skipping --sfx-out.");
      } else {
        fs.mkdirSync(path.dirname(opts.sfxOut), { recursive: true });
        console.log(`Rendering deterministic WebAudio SFX stem -> ${opts.sfxOut}...`);
        const wavB64 = await page.evaluate(async () => await window.renderSfxWav());
        fs.writeFileSync(opts.sfxOut, Buffer.from(wavB64, "base64"));
        console.log(`Saved SFX stem: ${opts.sfxOut}`);
      }
      if (opts.sfxOnly) {
        if (pageErrors.length > 0) {
          throw new Error(`SFX render hit ${pageErrors.length} browser pageerror(s); check logs above.`);
        }
        return;
      }
    }

    if (opts.check) {
      fs.mkdirSync(opts.checksDir, { recursive: true });
      const plan = buildCheckPlan(meta, opts);
      console.log(`Capturing ${plan.length} check snapshot(s) to ${opts.checksDir}...`);
      const manifestItems = [];
      for (let idx = 0; idx < plan.length; idx++) {
        const item = plan[idx];
        await renderStep(item.time);
        const fileName = `${item.tag}.png`;
        const pngPath = path.join(opts.checksDir, fileName);
        await page.screenshot({ path: pngPath, type: "png" });
        manifestItems.push({
          index: idx,
          time: Number(item.time.toFixed(3)),
          tag: item.tag,
          kind: item.kind || "sample",
          ...(item.delta_pair_id ? { delta_pair_id: item.delta_pair_id } : {}),
          file: fileName,
          beat_id: item.beat_id,
          layout_archetype: item.layout_archetype
        });
        console.log(`  t=${item.time.toFixed(2)}s -> ${fileName}`);
      }
      fs.writeFileSync(
        path.join(opts.checksDir, "checks_manifest.json"),
        JSON.stringify(
          {
            total_duration_sec: Number(meta.totalDuration.toFixed(3)),
            items: manifestItems
          },
          null,
          2
        ) + "\n",
        "utf-8"
      );
      if (externalRequests.length > 0) {
        throw new Error(`Blocked ${externalRequests.length} external network request(s); Stage 2 must run 100% offline.`);
      }
      if (pageErrors.length > 0) {
        throw new Error(`Check snapshots hit ${pageErrors.length} browser pageerror(s); check logs above.`);
      }
      console.log("Visual check snapshots complete.");
    } else {
      fs.mkdirSync(path.dirname(opts.out), { recursive: true });
      const totalFrames = Math.max(1, Math.ceil(meta.totalDuration * opts.fps));
      console.log(
        `Rendering ${totalFrames} frames (${meta.totalDuration.toFixed(2)}s @ ${opts.fps} fps, ${opts.width}x${opts.height}) -> ${opts.out}`
      );

      const ffArgs = [
        "-y",
        "-f", "image2pipe",
        "-vcodec", "png",
        "-r", String(opts.fps),
        "-i", "pipe:0",
        ...(opts.audio ? ["-i", opts.audio] : []),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-crf", String(opts.crf),
        "-r", String(opts.fps),
        "-color_primaries", "bt709",
        "-color_trc", "bt709",
        "-colorspace", "bt709",
        ...(opts.audio ? ["-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest"] : []),
        "-movflags", "+faststart",
        opts.out
      ];

      ffmpeg = spawn(ffmpegBin, ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
      let ffErr = "";
      ffmpeg.stderr.on("data", (chunk) => {
        ffErr += chunk.toString();
      });

      const ffDone = new Promise((resolve, reject) => {
        ffmpeg.on("error", reject);
        ffmpeg.on("close", (code) => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg exited with code ${code}\n${ffErr}`));
        });
      });

      for (let frame = 0; frame < totalFrames; frame++) {
        const t = Math.min(meta.totalDuration, frame / opts.fps);
        await renderStep(t);
        const png = await page.screenshot({ type: "png" });
        if (!ffmpeg.stdin.write(png)) {
          await once(ffmpeg.stdin, "drain");
        }
        if (frame % opts.fps === 0 || frame === totalFrames - 1) {
          const pct = (((frame + 1) / totalFrames) * 100).toFixed(1);
          process.stdout.write(`\rFrame ${frame + 1}/${totalFrames} (${pct}%)`);
        }
      }

      process.stdout.write("\nFinalizing MP4...\n");
      ffmpeg.stdin.end();
      await ffDone;
      if (externalRequests.length > 0) {
        throw new Error(`Blocked ${externalRequests.length} external network request(s); Stage 2 must run 100% offline.`);
      }
      if (pageErrors.length > 0) {
        throw new Error(`Captured with ${pageErrors.length} browser pageerror(s); check logs above.`);
      }
      console.log(`Done! Saved video to: ${opts.out}`);
    }
  } finally {
    await cleanup();
  }
}

main().catch((err) => {
  console.error(err?.stack || err?.message || err);
  process.exit(1);
});
