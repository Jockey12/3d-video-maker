#!/usr/bin/env node
/**
 * sync_voiceover.mjs — Align beat_sheet.json & generate word_timings.json from a voiceover file.
 *
 * Usage:
 *   node sync_voiceover.mjs <beat_sheet.json> <voiceover.(wav|mp3|m4a)> [options]
 *
 * Options:
 *   --out-dir <dir>       Output directory (default: directory of beat_sheet.json)
 *   --cuts <t1,t2,...>    Manual beat boundary timestamps (sec) inside synced audio
 *   --whisper-json <path> Optional Whisper/ASR JSON containing word timestamps
 *   --no-trim             Keep original leading/trailing silence untouched
 *   -h, --help            Show help
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { resolveBin } from "./_lib.mjs";

function printHelp() {
  console.log(`Usage: node sync_voiceover.mjs <beat_sheet.json> [voiceover.(wav|mp3|m4a)] [options]

Options:
  --init-only           Validate beat_sheet.json and emit initial segments.js + script.txt (no audio yet)
  --out-dir <dir>       Output directory (default: directory of beat_sheet.json)
  --cuts <t1,t2,...>    Manual beat boundary timestamps (sec, ascending)
  --whisper-json <path> Optional Whisper JSON with word-level timestamps
  --no-trim             Preserve original leading/trailing silence
  -h, --help            Show this help message`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    beatSheetPath: null,
    audioPath: null,
    outDir: null,
    cuts: null,
    whisperJson: null,
    noTrim: false,
    initOnly: false
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--init-only") {
      opts.initOnly = true;
    } else if (a === "--out-dir" && args[i + 1]) {
      opts.outDir = path.resolve(args[++i]);
    } else if (a === "--cuts" && args[i + 1]) {
      opts.cuts = args[++i].split(",").map((v) => Number(v.trim()));
    } else if (a === "--whisper-json" && args[i + 1]) {
      opts.whisperJson = path.resolve(args[++i]);
    } else if (a === "--no-trim") {
      opts.noTrim = true;
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown option: ${a}`);
    } else if (!opts.beatSheetPath) {
      opts.beatSheetPath = path.resolve(a);
    } else if (!opts.audioPath) {
      opts.audioPath = path.resolve(a);
    } else {
      throw new Error(`Unexpected positional argument: ${a}`);
    }
  }

  if (!opts.beatSheetPath || (!opts.initOnly && !opts.audioPath)) {
    printHelp();
    process.exit(1);
  }
  if (!fs.existsSync(opts.beatSheetPath)) throw new Error(`beat_sheet.json not found: ${opts.beatSheetPath}`);
  if (opts.audioPath && !fs.existsSync(opts.audioPath)) throw new Error(`Voiceover file not found: ${opts.audioPath}`);
  if (opts.whisperJson && !fs.existsSync(opts.whisperJson)) {
    throw new Error(`Whisper JSON not found: ${opts.whisperJson}`);
  }
  opts.outDir = opts.outDir || path.dirname(opts.beatSheetPath);
  return opts;
}

function getDuration(ffprobeBin, filePath) {
  const out = execFileSync(
    ffprobeBin,
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { encoding: "utf-8" }
  ).trim();
  const dur = Number(out);
  if (!Number.isFinite(dur) || dur <= 0) throw new Error(`Could not read duration of ${filePath}`);
  return dur;
}

function detectSilences(ffmpegBin, filePath, noiseDb = -35, minDur = 0.14) {
  const proc = spawnSync(
    ffmpegBin,
    ["-hide_banner", "-i", filePath, "-af", `silencedetect=noise=${noiseDb}dB:d=${minDur}`, "-f", "null", "-"],
    { encoding: "utf-8" }
  );
  const pauses = [];
  let curStart = null;
  for (const line of (proc.stderr || "").split("\n")) {
    const ms = line.match(/silence_start:\s*([0-9.]+)/);
    if (ms) curStart = Number(ms[1]);
    const me = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (me && curStart !== null) {
      const end = Number(me[1]);
      const dur = Number(me[2]);
      pauses.push({ start: curStart, end, mid: (curStart + end) * 0.5, dur });
      curStart = null;
    }
  }
  return pauses;
}

function estimateSyllables(word) {
  const clean = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!clean) return 1;
  if (/^\d+$/.test(clean)) return Math.max(1, clean.length);
  const groups = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function wordSpeakWeight(word) {
  const syl = estimateSyllables(word);
  let pauseHold = 0;
  if (/[.!?\u2014]$/.test(word)) pauseHold = 1.6;
  else if (/[,;:]$/.test(word)) pauseHold = 0.8;
  return syl + pauseHold;
}

function stripExpressionTags(text) {
  return String(text || "").replace(/<[a-zA-Z][^>\n]*>/g, " ").replace(/\s+/g, " ").trim();
}

function pickPauseCuts(duration, beats, pauses) {
  const nCuts = beats.length - 1;
  if (nCuts <= 0) return [];

  const beatWeights = beats.map((b) => {
    const words = stripExpressionTags(b.narration).split(/\s+/).filter(Boolean);
    return Math.max(1, words.reduce((acc, w) => acc + wordSpeakWeight(w), 0));
  });
  const totalW = beatWeights.reduce((a, b) => a + b, 0);

  const targets = [];
  let acc = 0;
  for (let i = 0; i < nCuts; i++) {
    acc += beatWeights[i];
    targets.push((acc / totalW) * duration);
  }

  const cuts = [];
  const used = new Set();
  let prev = 0.25;
  const searchRadius = Math.max(1.1, duration * 0.12);

  for (let i = 0; i < nCuts; i++) {
    const target = targets[i];
    const minValid = prev + 0.6;
    const maxValid = duration - 0.6 * (nCuts - i);
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let j = 0; j < pauses.length; j++) {
      if (used.has(j)) continue;
      const p = pauses[j];
      if (p.mid < minValid || p.mid > maxValid) continue;
      const dist = Math.abs(p.mid - target);
      if (dist <= searchRadius) {
        const score = dist - Math.min(p.dur, 0.8) * 0.65;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = j;
        }
      }
    }

    const chosen = bestIdx !== -1
      ? pauses[bestIdx].mid
      : Math.max(minValid, Math.min(maxValid, target));
    if (bestIdx !== -1) used.add(bestIdx);
    const rounded = Number(chosen.toFixed(3));
    cuts.push(rounded);
    prev = rounded;
  }
  return cuts;
}

function buildActiveIntervals(spanStart, spanEnd, pauses) {
  const active = [];
  let cursor = spanStart;
  for (const p of pauses) {
    if (p.end <= spanStart || p.start >= spanEnd) continue;
    const ps = Math.max(spanStart, p.start);
    const pe = Math.min(spanEnd, p.end);
    if (ps - cursor > 0.04) active.push([cursor, ps]);
    cursor = Math.max(cursor, pe);
  }
  if (spanEnd - cursor > 0.04) active.push([cursor, spanEnd]);
  return active.length > 0 ? active : [[spanStart, spanEnd]];
}

function buildWordTimingsFromBeats(beats, totalDuration, finePauses) {
  const wordsOut = [];
  for (let bi = 0; bi < beats.length; bi++) {
    const b = beats[bi];
    const rawWords = stripExpressionTags(b.narration).split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) continue;

    const intervals = buildActiveIntervals(b.start_sec, b.end_sec, finePauses);
    const totalActive = intervals.reduce((acc, [s, e]) => acc + (e - s), 0);
    const weights = rawWords.map((w) => wordSpeakWeight(w));
    const totalWeight = weights.reduce((a, w) => a + w, 0);

    // Map cumulative speech offset inside active speech intervals to real timeline time
    const mapOffsetToTime = (offset) => {
      let rem = Math.max(0, Math.min(totalActive, offset));
      for (const [s, e] of intervals) {
        const len = e - s;
        if (rem <= len + 1e-6) return s + rem;
        rem -= len;
      }
      return intervals[intervals.length - 1][1];
    };

    let wAcc = 0;
    for (let wi = 0; wi < rawWords.length; wi++) {
      const wStart = mapOffsetToTime((wAcc / totalWeight) * totalActive);
      wAcc += weights[wi];
      const wEnd = mapOffsetToTime((wAcc / totalWeight) * totalActive);
      const token = rawWords[wi];
      const isEmphasized = /\d/.test(token) || /^[A-Z]{2,}$/.test(token.replace(/[^A-Za-z]/g, ""));
      wordsOut.push({
        word: token,
        start_sec: Number(wStart.toFixed(3)),
        end_sec: Number(Math.max(wStart + 0.04, wEnd).toFixed(3)),
        beat_id: b.id ?? bi,
        ...(isEmphasized ? { highlight: true } : {})
      });
    }
  }
  return { total_duration_sec: Number(totalDuration.toFixed(3)), words: wordsOut };
}

function loadWhisperWords(whisperPath, beats, totalDuration) {
  const raw = JSON.parse(fs.readFileSync(whisperPath, "utf-8"));
  const flat = [];
  if (Array.isArray(raw.words)) {
    flat.push(...raw.words);
  } else if (Array.isArray(raw.segments)) {
    for (const seg of raw.segments) {
      if (Array.isArray(seg.words)) flat.push(...seg.words);
    }
  }
  if (flat.length === 0) {
    throw new Error("Whisper JSON contained no word-level timestamps (.words or .segments[].words).");
  }
  const words = flat.map((w) => {
    const text = String(w.word ?? w.text ?? "").trim();
    const s = Number(w.start ?? w.start_sec ?? 0);
    const e = Number(w.end ?? w.end_sec ?? s + 0.1);
    const mid = (s + e) * 0.5;
    let beatId = beats[0]?.id ?? 0;
    for (let i = 0; i < beats.length; i++) {
      if (mid >= beats[i].start_sec && mid <= beats[i].end_sec) {
        beatId = beats[i].id ?? i;
        break;
      }
    }
    return {
      word: text,
      start_sec: Number(s.toFixed(3)),
      end_sec: Number(Math.max(s + 0.04, e).toFixed(3)),
      beat_id: beatId
    };
  }).filter((w) => w.word.length > 0);

  return { total_duration_sec: Number(totalDuration.toFixed(3)), words };
}

function normalizeToken(tok) {
  return String(tok || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findWordTriggerSec(words, beatId, targetPhrase) {
  const cleanTarget = normalizeToken(targetPhrase);
  if (!cleanTarget) return null;
  const beatWords = (words || []).filter((w) => (w.beat_id ?? 0) === beatId);
  for (const w of beatWords) {
    if (normalizeToken(w.word) === cleanTarget) return Number(w.start_sec);
  }
  for (const w of beatWords) {
    const nw = normalizeToken(w.word);
    if (nw && (nw.includes(cleanTarget) || cleanTarget.includes(nw))) return Number(w.start_sec);
  }
  return null;
}

function resolveZoneOverlays(beats, words, defaultLayout = "hero_with_deck") {
  const out = [];
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    const beatId = b.id ?? i;
    const bStart = Number(b.start_sec);
    const bEnd = Number(b.end_sec);
    const bDur = Math.max(0.05, bEnd - bStart);
    const beatLayout = b.layout_archetype || defaultLayout;
    const list = Array.isArray(b.zone_overlays) ? b.zone_overlays : [];

    list.forEach((ov, oi) => {
      const enterU = Math.max(0, Math.min(0.95, Number(ov.enter_u ?? 0.05)));
      const exitU = Math.max(enterU + 0.05, Math.min(1.0, Number(ov.exit_u ?? 0.98)));
      const trigSec = ov.trigger_word ? findWordTriggerSec(words, beatId, ov.trigger_word) : null;
      const startSec = trigSec !== null
        ? Math.max(bStart, Math.min(bEnd - 0.25, trigSec))
        : Number((bStart + enterU * bDur).toFixed(3));
      const endSec = Number(Math.max(startSec + 0.25, Math.min(bEnd, bStart + exitU * bDur)).toFixed(3));

      let highlightSec = null;
      if (ov.highlight_word) {
        highlightSec = findWordTriggerSec(words, beatId, ov.highlight_word);
      }
      if (highlightSec === null && ov.highlight_u != null) {
        highlightSec = Number((bStart + Math.max(0, Math.min(1, Number(ov.highlight_u))) * bDur).toFixed(3));
      }

      const resolvedU = Number(((startSec - bStart) / bDur).toFixed(3));
      ov.resolved_at_sec = startSec;
      ov.resolved_u = resolvedU;

      out.push({
        id: ov.id || `beat_${i}_ov_${oi}`,
        beat_id: beatId,
        layout_archetype: beatLayout,
        zone: ov.zone || "lower_deck",
        type: ov.type || "metric_card",
        ...(ov.variant ? { variant: ov.variant } : {}),
        ...(ov.chrome ? { chrome: ov.chrome } : {}),
        tone: ov.tone || "cyan",
        content: ov.content,
        props: ov.props || {},
        start_sec: startSec,
        end_sec: endSec,
        ...(highlightSec !== null ? { highlight_sec: highlightSec } : {})
      });
    });
  }
  return out;
}

function buildHudBadges(beats) {
  const badges = [];
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    const ost = b.on_screen_text;
    const list = ost && typeof ost === "object" && Array.isArray(ost.hud_badges)
      ? ost.hud_badges
      : b.label
        ? [`BEAT 0${i + 1} • ${String(b.label).toUpperCase()}`]
        : [];
    list.slice(0, 2).forEach((text, idx) => {
      badges.push({
        id: `beat_${i}_badge_${idx}`,
        text: String(text),
        start_sec: b.start_sec,
        end_sec: b.end_sec,
        x: 540,
        y: idx === 0 ? 96 : 154,
        tone: idx === 0 ? "cyan" : "slate"
      });
    });
  }
  return badges;
}

function remapBeatChildren(beat, oldStart, oldEnd, newStart, newEnd) {
  const oldDur = Math.max(1e-3, oldEnd - oldStart);
  const newDur = Math.max(1e-3, newEnd - newStart);
  const remap = (t) => {
    const num = Number(t);
    if (!Number.isFinite(num)) return newStart;
    const u = Math.max(0, Math.min(1, (num - oldStart) / oldDur));
    return Number((newStart + u * newDur).toFixed(3));
  };

  if (beat.scene_action && typeof beat.scene_action === "object" && Array.isArray(beat.scene_action.state_changes)) {
    beat.scene_action.state_changes = beat.scene_action.state_changes.map((sc) => ({
      ...sc,
      at_sec: remap(sc.at_sec)
    }));
  }
  if (beat.sfx_cue && typeof beat.sfx_cue === "object" && "at_sec" in beat.sfx_cue) {
    beat.sfx_cue = { ...beat.sfx_cue, at_sec: remap(beat.sfx_cue.at_sec) };
  }
  if (Array.isArray(beat.zone_overlays)) {
    beat.zone_overlays = beat.zone_overlays.map((ov) => ({
      ...ov,
      ...(ov.at_sec != null ? { at_sec: remap(ov.at_sec) } : {})
    }));
  }
}

function writeSegmentsJs(outDir, beats, totalDurationSec, headerComment, extra = {}) {
  const legacySegments = beats.map((b, i) => ({
    id: b.id ?? i,
    label: b.label || `Beat ${i + 1}`,
    start: b.start_sec,
    end: b.end_sec,
    start_sec: b.start_sec,
    end_sec: b.end_sec,
    caption: typeof b.on_screen_text === "string"
      ? stripExpressionTags(b.on_screen_text)
      : stripExpressionTags(b.on_screen_text?.caption || b.narration)
  }));
  const segmentsJsPath = path.join(outDir, "segments.js");
  const layoutArch = extra.layoutArchetype || "hero_with_deck";
  const zoneOverlays = extra.zoneOverlays || [];
  fs.writeFileSync(
    segmentsJsPath,
    `// ${headerComment}\nwindow.BEATS = ${JSON.stringify(beats, null, 2)};\nwindow.SEGMENTS = ${JSON.stringify(legacySegments, null, 2)};\nwindow.LAYOUT_ARCHETYPE = ${JSON.stringify(layoutArch)};\nwindow.ZONE_OVERLAYS = ${JSON.stringify(zoneOverlays, null, 2)};\nwindow.TOTAL_DURATION = ${Number(totalDurationSec.toFixed(3))};\nwindow.TOTAL_SECONDS = window.TOTAL_DURATION;\n`,
    "utf-8"
  );
  return segmentsJsPath;
}

function validateBeatContinuity(sheet) {
  const total = Number(sheet.total_duration_sec);
  if (!Number.isFinite(total) || total <= 0) throw new Error("total_duration_sec must be positive.");
  const beats = sheet.beats;
  if (Math.abs(Number(beats[0].start_sec) - 0) > 1e-2) {
    throw new Error(`Beat 0 start_sec (${beats[0].start_sec}) must equal 0.`);
  }
  for (let i = 0; i < beats.length; i++) {
    const s = Number(beats[i].start_sec);
    const e = Number(beats[i].end_sec);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) {
      throw new Error(`Beat ${i} has invalid [start_sec, end_sec]: [${s}, ${e}]`);
    }
    if (i > 0 && Math.abs(s - Number(beats[i - 1].end_sec)) > 1e-2) {
      throw new Error(`Gap/overlap before beat ${i}: prev end ${beats[i - 1].end_sec} vs start ${s}`);
    }
  }
  const lastEnd = Number(beats[beats.length - 1].end_sec);
  if (Math.abs(lastEnd - total) > 0.05) {
    throw new Error(`Last beat end_sec (${lastEnd}) must match total_duration_sec (${total}).`);
  }
}

function main() {
  const opts = parseArgs(process.argv);

  fs.mkdirSync(opts.outDir, { recursive: true });
  const sheet = JSON.parse(fs.readFileSync(opts.beatSheetPath, "utf-8"));
  if (!Array.isArray(sheet.beats) || sheet.beats.length === 0) {
    throw new Error("beat_sheet.json must contain a non-empty beats[] array.");
  }

  if (opts.initOnly) {
    validateBeatContinuity(sheet);
    const defaultLayout = sheet.layout_archetype || "hero_with_deck";
    const totalDur = Number(sheet.total_duration_sec);
    const estWords = buildWordTimingsFromBeats(sheet.beats, totalDur, []);
    const zoneOverlays = resolveZoneOverlays(sheet.beats, estWords.words, defaultLayout);
    const segmentsJsPath = writeSegmentsJs(
      opts.outDir,
      sheet.beats,
      totalDur,
      "Initialized from estimated beat_sheet.json by sync_voiceover.mjs --init-only",
      { layoutArchetype: defaultLayout, zoneOverlays }
    );
    const wordTimingsPath = path.join(opts.outDir, "word_timings.json");
    fs.writeFileSync(
      wordTimingsPath,
      JSON.stringify(
        {
          ...estWords,
          estimated: true,
          layout_archetype: defaultLayout,
          hud_badges: buildHudBadges(sheet.beats),
          zone_overlays: zoneOverlays
        },
        null,
        2
      ) + "\n",
      "utf-8"
    );
    const scriptPath = path.join(opts.outDir, "script.txt");
    const scriptLines = sheet.beats
      .map((b) => String(b.tts_narration || b.narration || "").trim())
      .filter(Boolean)
      .join("\n\n");
    fs.writeFileSync(scriptPath, scriptLines + "\n", "utf-8");
    console.log(
      `Initialized ${segmentsJsPath}, ${wordTimingsPath} (estimated), and ${scriptPath} (${sheet.total_duration_sec}s estimated).`
    );
    return;
  }

  const ffmpegBin = resolveBin("ffmpeg");
  const ffprobeBin = resolveBin("ffprobe");

  // Preserve original un-synced beat sheet once
  const estBackup = path.join(opts.outDir, "beat_sheet.estimated.json");
  if (!fs.existsSync(estBackup)) {
    fs.writeFileSync(estBackup, JSON.stringify(sheet, null, 2) + "\n", "utf-8");
  }

  const rawDur = getDuration(ffprobeBin, opts.audioPath);
  let trimStart = 0;
  let trimEnd = rawDur;
  if (!opts.noTrim) {
    const rawPauses = detectSilences(ffmpegBin, opts.audioPath, -36, 0.14);
    if (rawPauses[0] && rawPauses[0].start < 0.12) {
      trimStart = Math.max(0, rawPauses[0].end - 0.06);
    }
    const lastP = rawPauses[rawPauses.length - 1];
    if (lastP && lastP.end > rawDur - 0.12) {
      trimEnd = Math.min(rawDur, lastP.start + 0.18);
    }
    if (trimEnd - trimStart < 1.0) {
      trimStart = 0;
      trimEnd = rawDur;
    }
  }

  const activeSpan = trimEnd - trimStart;
  const fadeOutStart = Math.max(0, activeSpan - 0.03).toFixed(3);
  const voOut = path.join(opts.outDir, "vo_synced.wav");

  execFileSync(
    ffmpegBin,
    [
      "-y", "-hide_banner", "-loglevel", "error",
      "-ss", trimStart.toFixed(3), "-to", trimEnd.toFixed(3), "-i", opts.audioPath,
      "-af", `highpass=f=80,afade=t=in:d=0.015,afade=t=out:st=${fadeOutStart}:d=0.03`,
      "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
      voOut
    ],
    { stdio: "inherit" }
  );

  const syncedDur = getDuration(ffprobeBin, voOut);
  const pauses = detectSilences(ffmpegBin, voOut, -34, 0.14);

  let cuts;
  if (opts.cuts) {
    if (opts.cuts.length !== sheet.beats.length - 1) {
      throw new Error(`--cuts requires exactly ${sheet.beats.length - 1} timestamps.`);
    }
    cuts = opts.cuts.map((c) => Number(c.toFixed(3)));
  } else {
    cuts = pickPauseCuts(syncedDur, sheet.beats, pauses);
  }

  const bounds = [0, ...cuts, Number(syncedDur.toFixed(3))];
  const updatedBeats = sheet.beats.map((b, i) => {
    const oldStart = Number(b.start_sec ?? 0);
    const oldEnd = Number(b.end_sec ?? sheet.total_duration_sec ?? syncedDur);
    const newStart = bounds[i];
    const newEnd = bounds[i + 1];
    const copy = structuredClone(b);
    copy.id = copy.id ?? i;
    copy.start_sec = newStart;
    copy.end_sec = newEnd;
    remapBeatChildren(copy, oldStart, oldEnd, newStart, newEnd);
    return copy;
  });

  const updatedSheet = {
    ...sheet,
    total_duration_sec: Number(syncedDur.toFixed(3)),
    beats: updatedBeats
  };
  const outSheetPath = path.join(opts.outDir, "beat_sheet.json");
  const defaultLayout = sheet.layout_archetype || "hero_with_deck";

  // Build word_timings.json + resolve zone_overlays
  const finePauses = detectSilences(ffmpegBin, voOut, -34, 0.09);
  const baseWords = opts.whisperJson
    ? loadWhisperWords(opts.whisperJson, updatedBeats, syncedDur)
    : buildWordTimingsFromBeats(updatedBeats, syncedDur, finePauses);
  const zoneOverlays = resolveZoneOverlays(updatedBeats, baseWords.words, defaultLayout);

  updatedSheet.beats = updatedBeats;
  fs.writeFileSync(outSheetPath, JSON.stringify(updatedSheet, null, 2) + "\n", "utf-8");

  // Write Three.js-compatible segments.js alongside beat_sheet.json
  const segmentsJsPath = writeSegmentsJs(
    opts.outDir,
    updatedBeats,
    syncedDur,
    `Auto-synced to ${path.basename(opts.audioPath)} by sync_voiceover.mjs`,
    { layoutArchetype: defaultLayout, zoneOverlays }
  );

  const wordTimings = {
    ...baseWords,
    estimated: false,
    layout_archetype: defaultLayout,
    hud_badges: buildHudBadges(updatedBeats),
    zone_overlays: zoneOverlays
  };
  const wordTimingsPath = path.join(opts.outDir, "word_timings.json");
  fs.writeFileSync(wordTimingsPath, JSON.stringify(wordTimings, null, 2) + "\n", "utf-8");

  console.log(`Synced voiceover: ${voOut} (${syncedDur.toFixed(2)}s)`);
  console.log(`Updated: ${outSheetPath}, ${segmentsJsPath}, ${wordTimingsPath}`);
  for (const b of updatedBeats) {
    console.log(`  Beat ${b.id} (${b.label || ""}): ${b.start_sec.toFixed(2)}s -> ${b.end_sec.toFixed(2)}s`);
  }
}

main();
