#!/usr/bin/env node
/**
 * render_stage3.mjs — Single-Source Stage 3 Motion Graphics & Kinetic Typography Compositor.
 *
 * Uses resources/stage3_renderer.mjs directly (via @remotion/renderer when installed,
 * or via deterministic Playwright RGBA overlay + FFmpeg compositor by default).
 *
 * Supports:
 *   - Full video render:   --video base_3d.mp4 --beats beat_sheet.json --words word_timings.json --out remotion_comp.mp4
 *   - Fast Pre-VO check:   --checks-in checks/ --beats beat_sheet.json --words word_timings.json --check
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MIME_TYPES, loadPlaywright, resolveBin, resolveMountedAsset } from "./_lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESOURCES_DIR = path.resolve(__dirname, "..", "resources");
const REMOTION_TEMPLATE_DIR = path.join(RESOURCES_DIR, "remotion");

function printHelp() {
  console.log(`Usage: node render_stage3.mjs [--video <path> | --checks-in <dir>] --beats <beat_sheet.json> --words <word_timings.json> [options]

Options:
  --video <path>       Stage 2 base 3D video (1080x1920)
  --checks-in <dir>    Stage 2 checks/ directory (for fast pre-VO --check compositing without MP4)
  --beats <path>       Stage 1 beat_sheet.json
  --words <path>       word_timings.json from sync_voiceover.mjs
  --out <path>         Output MP4 path (default: <dir>/remotion_comp.mp4)
  --fps <n>            Frame rate (default: 60)
  --crf <n>            x264 CRF quality (default: 16)
  --check              Export Stage 3 composited keyframe PNGs + run Pixel-Occupancy & Contrast Linter
  --checks-dir <dir>   Output directory for --check PNGs (default: <dir>/checks_stage3)
  --no-lint            Skip Pixel-Occupancy & Contrast Linter during --check
  --force-fallback     Use Playwright + FFmpeg compositor even if Remotion is installed
  -h, --help           Show help`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    video: null,
    checksIn: null,
    beats: null,
    words: null,
    out: null,
    fps: 60,
    crf: 16,
    check: false,
    checksDir: null,
    noLint: false,
    forceFallback: false
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--video" && args[i + 1]) opts.video = path.resolve(args[++i]);
    else if (a === "--checks-in" && args[i + 1]) opts.checksIn = path.resolve(args[++i]);
    else if (a === "--beats" && args[i + 1]) opts.beats = path.resolve(args[++i]);
    else if (a === "--words" && args[i + 1]) opts.words = path.resolve(args[++i]);
    else if (a === "--out" && args[i + 1]) opts.out = path.resolve(args[++i]);
    else if (a === "--fps" && args[i + 1]) opts.fps = Number(args[++i]);
    else if (a === "--crf" && args[i + 1]) opts.crf = Number(args[++i]);
    else if (a === "--check") opts.check = true;
    else if (a === "--checks-dir" && args[i + 1]) opts.checksDir = path.resolve(args[++i]);
    else if (a === "--no-lint") opts.noLint = true;
    else if (a === "--force-fallback") opts.forceFallback = true;
    else throw new Error(`Unknown or incomplete argument: ${a}`);
  }
  const hasChecksInMode = opts.check && Boolean(opts.checksIn);
  if ((!opts.video && !hasChecksInMode) || !opts.beats || !opts.words) {
    printHelp();
    process.exit(1);
  }
  if (opts.video && !fs.existsSync(opts.video)) throw new Error(`--video file not found: ${opts.video}`);
  if (opts.checksIn && !fs.existsSync(opts.checksIn)) throw new Error(`--checks-in dir not found: ${opts.checksIn}`);
  for (const [label, file] of [["--beats", opts.beats], ["--words", opts.words]]) {
    if (!fs.existsSync(file)) throw new Error(`${label} file not found: ${file}`);
  }
  const baseDir = opts.video ? path.dirname(opts.video) : path.dirname(opts.beats);
  opts.out = opts.out || path.join(baseDir, "remotion_comp.mp4");
  opts.checksDir = opts.checksDir || path.join(baseDir, "checks_stage3");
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

function buildOverlayHtml(payload) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; width: 1080px; height: 1920px; background: transparent; overflow: hidden; }
</style>
<style id="stage3-css"></style>
</head>
<body>
<div id="root"></div>
<script type="module">
  import { STAGE3_CSS, mountStage3, updateStage3AtFrame } from "http://waitwhy.local/__skill_resources__/stage3_renderer.mjs";
  document.getElementById("stage3-css").textContent = STAGE3_CSS;
  const DATA = ${JSON.stringify(payload)};
  const handle = mountStage3(document.getElementById("root"), DATA);
  window.renderOverlayAtFrame = (frame) => updateStage3AtFrame(handle, frame);
  window.renderOverlayAtFrame(0);
  window.STAGE3_READY = true;
</script>
</body>
</html>`;
}

function loadCheckPlanFromDir(checksInDir, beatSheet) {
  const manifestPath = path.join(checksInDir, "checks_manifest.json");
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    if (Array.isArray(manifest.items) && manifest.items.length > 0) {
      return manifest.items
        .map((it) => ({
          ...it,
          basePng: path.join(checksInDir, it.file)
        }))
        .filter((it) => fs.existsSync(it.basePng));
    }
  }
  const pngs = fs
    .readdirSync(checksInDir)
    .filter((f) => f.endsWith(".png") && !f.startsWith("_"))
    .sort();
  const beats = beatSheet.beats || [];
  return pngs.map((file, idx) => {
    const b = beats[idx] || beats[beats.length - 1];
    const t = b ? (Number(b.start_sec) + Number(b.end_sec)) * 0.5 : idx * 2.0;
    return {
      index: idx,
      time: Number(t.toFixed(3)),
      tag: path.basename(file, ".png"),
      file,
      beat_id: b?.id ?? idx,
      layout_archetype: b?.layout_archetype || beatSheet.layout_archetype || "hero_with_deck",
      basePng: path.join(checksInDir, file)
    };
  });
}

async function measureStage3DomClearance(page) {
  return await page.evaluate(() => {
    const cap = document.querySelector(".ww-cap-wrap");
    const capVisible = cap && cap.style.display !== "none";
    const capRect = capVisible ? cap.getBoundingClientRect() : null;
    const cards = Array.from(document.querySelectorAll(".ww-zone-card"));
    let maxLowerBot = null;
    for (const c of cards) {
      const slot = c.parentElement;
      if (!slot || slot.style.display === "none") continue;
      const r = c.getBoundingClientRect();
      if (r.height <= 0) continue;
      if (r.top >= 650 && (maxLowerBot === null || r.bottom > maxLowerBot)) {
        maxLowerBot = r.bottom;
      }
    }
    return {
      capTop: capRect ? Number(capRect.top.toFixed(1)) : null,
      capBottom: capRect ? Number(capRect.bottom.toFixed(1)) : null,
      maxLowerBot: maxLowerBot !== null ? Number(maxLowerBot.toFixed(1)) : null
    };
  });
}

async function computeImageMotionDelta(page, pngPathA, pngPathB) {
  const b64A = fs.readFileSync(pngPathA).toString("base64");
  const b64B = fs.readFileSync(pngPathB).toString("base64");
  return await page.evaluate(
    async ({ urlA, urlB }) => {
      const loadImg = (src) =>
        new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = rej;
          img.src = src;
        });
      const [imgA, imgB] = await Promise.all([loadImg(urlA), loadImg(urlB)]);
      const draw = (img) => {
        const c = document.createElement("canvas");
        c.width = 540;
        c.height = 960;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 540, 960);
        return ctx.getImageData(0, 0, 540, 960).data;
      };
      const dA = draw(imgA);
      const dB = draw(imgB);
      let tot = 0;
      let changed = 0;
      // Scan active 9:16 region excluding bottom Shorts UI exclusion zone (y >= 1580 -> 790 at half-res)
      for (let y = 0; y < 790; y += 2) {
        for (let x = 0; x < 540; x += 2) {
          const idx = (y * 540 + x) * 4;
          const diff =
            Math.abs(dA[idx] - dB[idx]) +
            Math.abs(dA[idx + 1] - dB[idx + 1]) +
            Math.abs(dA[idx + 2] - dB[idx + 2]);
          tot++;
          if (diff > 18) changed++;
        }
      }
      return changed / Math.max(1, tot);
    },
    { urlA: `data:image/png;base64,${b64A}`, urlB: `data:image/png;base64,${b64B}` }
  );
}

async function runPixelOccupancyLinter(page, pairs, beatSheet, wordTimings) {
  const lightingMode = String(beatSheet?.lighting_mode || "").toLowerCase();
  const backdropPreset = String(beatSheet?.backdrop_preset || "").toLowerCase();
  const isOutdoor =
    lightingMode.startsWith("outdoor") ||
    lightingMode === "daylight" ||
    lightingMode === "golden_hour" ||
    lightingMode === "overcast" ||
    backdropPreset.startsWith("outdoor");

  const lintResults = [];
  for (const pair of pairs) {
    const compB64 = fs.readFileSync(pair.compPng).toString("base64");
    const baseB64 = pair.basePng && fs.existsSync(pair.basePng) ? fs.readFileSync(pair.basePng).toString("base64") : null;
    const stats = await page.evaluate(
      async ({ compDataUrl, baseDataUrl }) => {
        const loadImg = (src) =>
          new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = src;
          });
        const compImg = await loadImg(compDataUrl);
        const baseImg = baseDataUrl ? await loadImg(baseDataUrl) : null;

        const c1 = document.createElement("canvas");
        c1.width = 1080;
        c1.height = 1920;
        const ctx1 = c1.getContext("2d");
        ctx1.drawImage(compImg, 0, 0, 1080, 1920);
        const d1 = ctx1.getImageData(0, 0, 1080, 1920).data;

        let d0 = null;
        if (baseImg) {
          const c0 = document.createElement("canvas");
          c0.width = 1080;
          c0.height = 1920;
          const ctx0 = c0.getContext("2d");
          ctx0.drawImage(baseImg, 0, 0, 1080, 1920);
          d0 = ctx0.getImageData(0, 0, 1080, 1920).data;
        }

        let safeTot = 0, safeFg = 0;
        let topTot = 0, topFg = 0;
        let ctrTot = 0, ctrFg = 0, ctrLumaSum = 0, ctrLumaSqSum = 0;
        const ctrHist = new Uint32Array(256);
        let lowTot = 0, lowFg = 0;
        let expTot = 0, clipWhite = 0, lumaSum = 0, lumaSqSum = 0;
        let botTot = 0, botFg = 0;
        let s3DeltaTot = 0, s3DeltaCnt = 0;

        for (let y = 0; y < 1920; y += 2) {
          for (let x = 0; x < 1080; x += 2) {
            const idx = (y * 1080 + x) * 4;
            const r = d1[idx], g = d1[idx + 1], b = d1[idx + 2];
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            const maxC = Math.max(r, g, b);
            const isFg = luma > 38 || maxC > 45;

            if (y < 1580) {
              expTot++;
              lumaSum += luma;
              lumaSqSum += luma * luma;
              if (r > 250 && g > 250 && b > 250) clipWhite++;
            }
            if (x >= 64 && x <= 1016) {
              if (y >= 240 && y <= 1340) {
                safeTot++;
                if (isFg) safeFg++;
              }
              if (y >= 40 && y < 480) {
                topTot++;
                if (isFg) topFg++;
              } else if (y >= 480 && y < 1300) {
                ctrTot++;
                ctrLumaSum += luma;
                ctrLumaSqSum += luma * luma;
                ctrHist[Math.min(255, Math.max(0, Math.round(luma)))]++;
                if (isFg) ctrFg++;
              } else if (y >= 1300 && y <= 1560) {
                lowTot++;
                if (isFg) lowFg++;
              }
            }
            if (y >= 1600) {
              botTot++;
              if (isFg) botFg++;
            }
            if (d0 && y > 8 && !(y >= 1356 && y <= 1510)) {
              s3DeltaTot++;
              const dr = Math.abs(r - d0[idx]);
              const dg = Math.abs(g - d0[idx + 1]);
              const db = Math.abs(b - d0[idx + 2]);
              if (dr + dg + db > 28) s3DeltaCnt++;
            }
          }
        }
        const mean = lumaSum / Math.max(1, expTot);
        const stdDev = Math.sqrt(Math.max(0, lumaSqSum / Math.max(1, expTot) - mean * mean));

        const ctrMean = ctrLumaSum / Math.max(1, ctrTot);
        const ctrStdDev = Math.sqrt(Math.max(0, ctrLumaSqSum / Math.max(1, ctrTot) - ctrMean * ctrMean));
        const pctAt = (q) => {
          const target = Math.floor(ctrTot * q);
          let acc = 0;
          for (let i = 0; i < 256; i++) {
            acc += ctrHist[i];
            if (acc >= target) return i;
          }
          return 255;
        };
        const ctrContrastSpan = pctAt(0.95) - pctAt(0.10);

        return {
          lumaStdDev: Number(stdDev.toFixed(2)),
          meanLuma: Number(mean.toFixed(2)),
          safeOccupancy: safeFg / Math.max(1, safeTot),
          topBand: topFg / Math.max(1, topTot),
          centerBand: ctrFg / Math.max(1, ctrTot),
          ctrLumaStdDev: Number(ctrStdDev.toFixed(2)),
          ctrContrastSpan,
          lowerBand: lowFg / Math.max(1, lowTot),
          bloomClip: clipWhite / Math.max(1, expTot),
          bottomBleed: botFg / Math.max(1, botTot),
          stage3Delta: d0 ? s3DeltaCnt / Math.max(1, s3DeltaTot) : null
        };
      },
      {
        compDataUrl: `data:image/png;base64,${compB64}`,
        baseDataUrl: baseB64 ? `data:image/png;base64,${baseB64}` : null
      }
    );

    const reasons = [];
    if (stats.lumaStdDev < 2.5) reasons.push(`dead/blank frame (std=${stats.lumaStdDev})`);
    const maxMeanLuma = isOutdoor ? 215 : 135;
    if (stats.bloomClip > 0.18 || stats.meanLuma > maxMeanLuma) {
      reasons.push(`bloom blowout (${(stats.bloomClip * 100).toFixed(1)}% white, meanLuma=${stats.meanLuma})`);
    }
    if (!isOutdoor && stats.bottomBleed > 0.02) {
      reasons.push(`bottom Shorts UI bleed (${(stats.bottomBleed * 100).toFixed(1)}%)`);
    }
    const minSafe = pair.time <= 2.5 ? 0.018 : 0.022;
    if (stats.safeOccupancy < minSafe) {
      reasons.push(`sparse safe-zone (${(stats.safeOccupancy * 100).toFixed(1)}% < ${(minSafe * 100).toFixed(1)}%)`);
    }
    if (stats.ctrLumaStdDev < 6.0 || stats.ctrContrastSpan < 24) {
      reasons.push(`low center-band silhouette contrast (std=${stats.ctrLumaStdDev}, p95-p10=${stats.ctrContrastSpan})`);
    }
    const dl = pair.domLayout;
    if (dl && dl.maxLowerBot !== null) {
      if (dl.maxLowerBot > 1339) {
        reasons.push(`lower Stage 3 card spills into y=1336..1420 (bottom=${dl.maxLowerBot}px)`);
      }
      if (dl.capTop !== null && dl.capTop > 1050 && dl.capTop - dl.maxLowerBot < 23.5) {
        reasons.push(`card-vs-caption clearance < 24px (${(dl.capTop - dl.maxLowerBot).toFixed(1)}px)`);
      }
    }

    lintResults.push({ ...pair, stats, pass: reasons.length === 0, reasons });
  }

  // Video-wide aggregate checks across checked frames
  const avgCenter = lintResults.reduce((a, r) => a + r.stats.centerBand, 0) / Math.max(1, lintResults.length);
  const avgOuter =
    lintResults.reduce((a, r) => a + (r.stats.topBand + r.stats.lowerBand) * 0.5, 0) / Math.max(1, lintResults.length);
  const isFullBleed = (beatSheet.layout_archetype || "") === "full_bleed_3d";
  const outerThreshold = isFullBleed ? 0.015 : 0.025;
  const globalFailures = [];
  if (avgCenter < 0.035) {
    globalFailures.push(`Average center band occupancy ${(avgCenter * 100).toFixed(1)}% < 3.5%`);
  }
  if (avgOuter < outerThreshold) {
    globalFailures.push(
      `Average top/lower band occupancy ${(avgOuter * 100).toFixed(1)}% < ${(outerThreshold * 100).toFixed(1)}%`
    );
  }
  const hasOverlayContent =
    (wordTimings.zone_overlays?.length || 0) > 0 || (wordTimings.hud_badges?.length || 0) > 0;
  const anyPaired = lintResults.some((r) => r.stats.stage3Delta !== null);
  if (hasOverlayContent && anyPaired) {
    const maxDelta = Math.max(...lintResults.map((r) => r.stats.stage3Delta ?? 0));
    if (maxDelta < 0.002) {
      globalFailures.push("Stage 3 overlays rendered zero non-caption pixel delta across all checked frames.");
    }
  }

  // Temporal inter-frame motion delta checks
  const deltaGroups = new Map();
  for (const r of lintResults) {
    if (r.delta_pair_id) {
      if (!deltaGroups.has(r.delta_pair_id)) deltaGroups.set(r.delta_pair_id, []);
      deltaGroups.get(r.delta_pair_id).push(r);
    }
  }
  const motionReports = [];
  for (const [pairId, grp] of deltaGroups.entries()) {
    if (grp.length < 2) continue;
    grp.sort((a, b) => a.time - b.time);
    const pA = grp[0].basePng || grp[0].compPng;
    const pB = grp[grp.length - 1].basePng || grp[grp.length - 1].compPng;
    const delta = await computeImageMotionDelta(page, pA, pB);
    motionReports.push({ pairId, t0: grp[0].time, t1: grp[grp.length - 1].time, delta });
    if (delta < 0.0025) {
      globalFailures.push(
        `Frozen 3D motion in delta pair '${pairId}' (${grp[0].time.toFixed(2)}s -> ${grp[grp.length - 1].time.toFixed(2)}s): ${(delta * 100).toFixed(2)}% < 0.25%`
      );
    }
  }
  if (deltaGroups.size === 0 && lintResults.length >= 2) {
    let maxSeqDelta = 0;
    for (let i = 1; i < lintResults.length; i++) {
      const pA = lintResults[i - 1].basePng || lintResults[i - 1].compPng;
      const pB = lintResults[i].basePng || lintResults[i].compPng;
      const d = await computeImageMotionDelta(page, pA, pB);
      if (d > maxSeqDelta) maxSeqDelta = d;
    }
    motionReports.push({ pairId: "sequence_max", t0: lintResults[0].time, t1: lintResults[lintResults.length - 1].time, delta: maxSeqDelta });
    if (maxSeqDelta < 0.004) {
      globalFailures.push(`Static scene across checked frames (max inter-frame delta ${(maxSeqDelta * 100).toFixed(2)}% < 0.40%)`);
    }
  }

  console.log("\nPixel-Occupancy & Contrast Linter:");
  for (const r of lintResults) {
    const s = r.stats;
    const deltaStr = s.stage3Delta !== null ? ` s3=${(s.stage3Delta * 100).toFixed(1)}%` : "";
    const gapStr =
      r.domLayout?.maxLowerBot !== null && r.domLayout?.capTop !== null && r.domLayout?.capTop > 1050
        ? ` gap=${(r.domLayout.capTop - r.domLayout.maxLowerBot).toFixed(0)}px`
        : "";
    console.log(
      `  [${r.pass ? "PASS" : "FAIL"}] ${path.basename(r.compPng)} (t=${r.time.toFixed(2)}s) | safe=${(s.safeOccupancy * 100).toFixed(1)}% ctr=${(s.centerBand * 100).toFixed(1)}% ctrSpan=${s.ctrContrastSpan} bleed=${(s.bottomBleed * 100).toFixed(1)}% bloom=${(s.bloomClip * 100).toFixed(1)}%${deltaStr}${gapStr}${r.reasons.length ? " -> " + r.reasons.join("; ") : ""}`
    );
  }
  for (const mr of motionReports) {
    console.log(
      `  [MOTION] ${mr.pairId} (${mr.t0.toFixed(2)}s -> ${mr.t1.toFixed(2)}s): ${(mr.delta * 100).toFixed(2)}% changed pixels`
    );
  }
  if (globalFailures.length > 0) {
    for (const gf of globalFailures) console.error(`  [FAIL] Global: ${gf}`);
  }
  const failedFrames = lintResults.filter((r) => !r.pass);
  if (failedFrames.length > 0 || globalFailures.length > 0) {
    throw new Error(
      `Stage 3 Pixel-Occupancy Linter failed (${failedFrames.length} frame issue(s), ${globalFailures.length} global issue(s)).`
    );
  }
  console.log("Linter result: ALL CHECKS PASSED.");
}

async function renderWithRemotion(remotionNm, opts, beatSheet, wordTimings) {
  const { bundle } = await import(pathToFileURL(path.join(remotionNm, "@remotion", "bundler", "dist", "index.js")).href);
  const { selectComposition, renderMedia, renderStill } = await import(
    pathToFileURL(path.join(remotionNm, "@remotion", "renderer", "dist", "index.js")).href
  );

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
      zoneOverlays: wordTimings.zone_overlays || [],
      layoutArchetype: wordTimings.layout_archetype || beatSheet.layout_archetype || "hero_with_deck",
      beats: beatSheet.beats || []
    };
    const comp = await selectComposition({ serveUrl: bundled, id: "WaitWhyShort", inputProps });

    if (opts.check) {
      fs.mkdirSync(opts.checksDir, { recursive: true });
      const frames = [
        Math.round(Math.min(1.2, (comp.durationInFrames / opts.fps) * 0.15) * opts.fps),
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

async function renderWithFallback(opts, beatSheet, wordTimings) {
  const ffmpegBin = resolveBin("ffmpeg");
  const searchBase = opts.video ? path.dirname(opts.video) : path.dirname(opts.beats);
  const { chromium } = await loadPlaywright([searchBase, process.cwd(), __dirname]);
  const totalDurationSec = Number(beatSheet.total_duration_sec);
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * opts.fps));

  const html = buildOverlayHtml({
    topic: beatSheet.topic || "EXPLAINER",
    totalDurationSec,
    fps: opts.fps,
    words: wordTimings.words || [],
    hudBadges: wordTimings.hud_badges || [],
    zoneOverlays: wordTimings.zone_overlays || [],
    layoutArchetype: wordTimings.layout_archetype || beatSheet.layout_archetype || "hero_with_deck",
    beats: beatSheet.beats || []
  });

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on("pageerror", (err) => console.error("[Stage3 PageError]", err));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error("[Stage3 BrowserError]", msg.text());
    });

    const extraMounts = { "/__skill_resources__/": RESOURCES_DIR };
    await page.route("http://waitwhy.local/**", async (route) => {
      const url = new URL(route.request().url());
      const cleanPath = decodeURIComponent(url.pathname);
      if (cleanPath === "/overlay.html") {
        await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html });
        return;
      }
      const fp = resolveMountedAsset(RESOURCES_DIR, cleanPath, extraMounts);
      if (!fp) {
        await route.fulfill({ status: 404, body: "Not found" });
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      await route.fulfill({
        status: 200,
        contentType: MIME_TYPES[ext] || "application/octet-stream",
        body: fs.readFileSync(fp)
      });
    });

    await page.goto("http://waitwhy.local/overlay.html", { waitUntil: "load" });
    await page.waitForFunction(() => window.STAGE3_READY === true, { timeout: 15000 });

    if (opts.check) {
      fs.mkdirSync(opts.checksDir, { recursive: true });
      const lintPairs = [];

      if (opts.checksIn) {
        const plan = loadCheckPlanFromDir(opts.checksIn, beatSheet);
        if (plan.length === 0) throw new Error(`No PNG check frames found in ${opts.checksIn}`);
        for (const item of plan) {
          const frame = Math.min(totalFrames - 1, Math.max(0, Math.round(item.time * opts.fps)));
          await page.evaluate((f) => window.renderOverlayAtFrame(f), frame);
          const domLayout = await measureStage3DomClearance(page);
          const overlayPng = path.join(opts.checksDir, `_overlay_${item.index}.png`);
          const outPng = path.join(opts.checksDir, `stage3_${item.tag}.png`);
          await page.screenshot({ path: overlayPng, type: "png", omitBackground: true });
          execFileSync(ffmpegBin, [
            "-y", "-hide_banner", "-loglevel", "error",
            "-i", item.basePng, "-i", overlayPng,
            "-filter_complex", "[0:v][1:v]overlay=0:0[v]", "-map", "[v]",
            "-frames:v", "1", "-update", "1", outPng
          ]);
          fs.unlinkSync(overlayPng);
          console.log(`  t=${item.time.toFixed(2)}s -> ${path.basename(outPng)}`);
          lintPairs.push({
            time: item.time,
            compPng: outPng,
            basePng: item.basePng,
            kind: item.kind || "sample",
            delta_pair_id: item.delta_pair_id || null,
            domLayout
          });
        }
      } else {
        const checkTimes = [
          Math.min(1.2, totalDurationSec * 0.15),
          totalDurationSec * 0.5,
          Math.max(0, totalDurationSec - 1.5)
        ];
        for (let i = 0; i < checkTimes.length; i++) {
          const frame = Math.min(totalFrames - 1, Math.round(checkTimes[i] * opts.fps));
          await page.evaluate((f) => window.renderOverlayAtFrame(f), frame);
          const domLayout = await measureStage3DomClearance(page);
          const overlayPng = path.join(opts.checksDir, `_overlay_${i}.png`);
          const basePng = path.join(opts.checksDir, `_base_${i}.png`);
          const outPng = path.join(opts.checksDir, `stage3_check_${i}.png`);
          await page.screenshot({ path: overlayPng, type: "png", omitBackground: true });
          execFileSync(ffmpegBin, [
            "-y", "-hide_banner", "-loglevel", "error",
            "-ss", checkTimes[i].toFixed(3), "-i", opts.video,
            "-frames:v", "1", "-update", "1", basePng
          ]);
          execFileSync(ffmpegBin, [
            "-y", "-hide_banner", "-loglevel", "error",
            "-i", basePng, "-i", overlayPng,
            "-filter_complex", "[0:v][1:v]overlay=0:0[v]", "-map", "[v]",
            "-frames:v", "1", "-update", "1", outPng
          ]);
          fs.unlinkSync(overlayPng);
          console.log(`  t=${checkTimes[i].toFixed(2)}s -> ${path.basename(outPng)}`);
          lintPairs.push({ time: checkTimes[i], compPng: outPng, basePng, domLayout });
        }
      }

      if (!opts.noLint) {
        await runPixelOccupancyLinter(page, lintPairs, beatSheet, wordTimings);
      }
      for (const p of lintPairs) {
        if (p.basePng && path.basename(p.basePng).startsWith("_base_") && fs.existsSync(p.basePng)) {
          fs.unlinkSync(p.basePng);
        }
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

  const useRemotion =
    !opts.forceFallback &&
    !(opts.check && opts.checksIn) &&
    findRemotionNodeModules([
      REMOTION_TEMPLATE_DIR,
      opts.video ? path.dirname(opts.video) : path.dirname(opts.beats),
      process.cwd(),
      path.resolve(__dirname, "..", "..", "..", "..")
    ]);

  if (useRemotion) {
    console.log(`Using Remotion renderer from ${useRemotion}`);
    await renderWithRemotion(useRemotion, opts, beatSheet, wordTimings);
  } else {
    console.log("Using deterministic single-source Stage 3 Playwright + FFmpeg compositor.");
    await renderWithFallback(opts, beatSheet, wordTimings);
  }
}

main().catch((err) => {
  console.error(err?.stack || err?.message || err);
  process.exit(1);
});
