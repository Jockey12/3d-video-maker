#!/usr/bin/env node
/**
 * fetch_cc0_asset.mjs — Search, download, and cache 100% CC0 Public Domain PBR textures,
 * HDRIs, and GLTF/GLB 3D models from Poly Haven and ambientCG with atomic file locking
 * so parallel /video-swarm workers safely share `.agents/skills/3d-explainer-video/assets/cc0_cache/`.
 *
 * Usage:
 *   node fetch_cc0_asset.mjs search --type texture|model|hdri|all --q "cobblestone" [--source polyhaven|ambientcg|all] [--limit 10] [--json]
 *   node fetch_cc0_asset.mjs fetch --source polyhaven|ambientcg --id <asset_id> [--res 1k|2k|4k] [--format jpg|png] [--type texture|model|hdri] [--force]
 *   node fetch_cc0_asset.mjs list [--type texture|model|hdri|all] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_ROOT = path.resolve(__dirname, "..", "assets");
const CACHE_ROOT = path.join(ASSETS_ROOT, "cc0_cache");
const MANIFEST_PATH = path.join(CACHE_ROOT, "cache_manifest.json");
const USER_AGENT = "WaitWhyVideo-CC0AssetFetcher/1.0 (https://github.com/google-deepmind)";

function printHelp() {
  console.log(`Usage:
  node fetch_cc0_asset.mjs search --type <texture|model|hdri|all> --q <query> [--source polyhaven|ambientcg|all] [--limit 10] [--json]
  node fetch_cc0_asset.mjs fetch --source <polyhaven|ambientcg> --id <asset_id> [--res 1k|2k|4k] [--format jpg|png] [--type texture|model|hdri] [--force]
  node fetch_cc0_asset.mjs list [--type texture|model|hdri|all] [--json]`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0];
  if (!cmd || cmd === "-h" || cmd === "--help") {
    printHelp();
    process.exit(0);
  }
  const opts = {
    cmd,
    type: "all",
    q: "",
    source: "all",
    id: "",
    res: "1k",
    format: "jpg",
    limit: 10,
    json: false,
    force: false
  };
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a === "--type" && args[i + 1]) opts.type = args[++i].toLowerCase();
    else if ((a === "--q" || a === "--query") && args[i + 1]) opts.q = args[++i];
    else if (a === "--source" && args[i + 1]) opts.source = args[++i].toLowerCase();
    else if (a === "--id" && args[i + 1]) opts.id = args[++i];
    else if (a === "--res" && args[i + 1]) opts.res = args[++i].toLowerCase();
    else if (a === "--format" && args[i + 1]) opts.format = args[++i].toLowerCase();
    else if (a === "--limit" && args[i + 1]) opts.limit = Math.max(1, Number(args[++i]) || 10);
    else if (a === "--json") opts.json = true;
    else if (a === "--force") opts.force = true;
    else throw new Error(`Unknown or incomplete flag: ${a}`);
  }
  return opts;
}

function sleepMs(ms) {
  const sab = new SharedArrayBuffer(4);
  const arr = new Int32Array(sab);
  Atomics.wait(arr, 0, 0, ms);
}

function isPidAlive(pid) {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

function withDirLock(lockDir, fn, { timeoutMs = 120000, staleMs = 120000 } = {}) {
  fs.mkdirSync(path.dirname(lockDir), { recursive: true });
  const start = Date.now();
  while (true) {
    try {
      fs.mkdirSync(lockDir);
      fs.writeFileSync(
        path.join(lockDir, "owner.json"),
        JSON.stringify({ pid: process.pid, host: os.hostname(), createdAt: Date.now() }),
        "utf-8"
      );
      break;
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
      try {
        const ownerRaw = fs.readFileSync(path.join(lockDir, "owner.json"), "utf-8");
        const owner = JSON.parse(ownerRaw);
        const age = Date.now() - Number(owner.createdAt || 0);
        if (age > staleMs || (owner.host === os.hostname() && !isPidAlive(Number(owner.pid)))) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {
        const stat = fs.statSync(lockDir, { throwIfNoEntry: false });
        if (stat && Date.now() - stat.mtimeMs > staleMs) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error(`Timed out waiting for cache lock: ${lockDir}`);
      }
      sleepMs(80);
    }
  }
  try {
    return fn();
  } finally {
    fs.rmSync(lockDir, { recursive: true, force: true });
  }
}

async function withDirLockAsync(lockDir, fn, opts = {}) {
  fs.mkdirSync(path.dirname(lockDir), { recursive: true });
  const timeoutMs = opts.timeoutMs ?? 180000;
  const staleMs = opts.staleMs ?? 180000;
  const start = Date.now();
  while (true) {
    try {
      fs.mkdirSync(lockDir);
      fs.writeFileSync(
        path.join(lockDir, "owner.json"),
        JSON.stringify({ pid: process.pid, host: os.hostname(), createdAt: Date.now() }),
        "utf-8"
      );
      break;
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
      try {
        const owner = JSON.parse(fs.readFileSync(path.join(lockDir, "owner.json"), "utf-8"));
        const age = Date.now() - Number(owner.createdAt || 0);
        if (age > staleMs || (owner.host === os.hostname() && !isPidAlive(Number(owner.pid)))) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {
        const stat = fs.statSync(lockDir, { throwIfNoEntry: false });
        if (stat && Date.now() - stat.mtimeMs > staleMs) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error(`Timed out waiting for async cache lock: ${lockDir}`);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  try {
    return await fn();
  } finally {
    fs.rmSync(lockDir, { recursive: true, force: true });
  }
}

function readManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    return { version: 1, license_policy: "CC0-only", updatedAt: null, assets: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
    return {
      version: 1,
      license_policy: "CC0-only",
      updatedAt: parsed.updatedAt || null,
      assets: parsed.assets && typeof parsed.assets === "object" ? parsed.assets : {}
    };
  } catch {
    return { version: 1, license_policy: "CC0-only", updatedAt: null, assets: {} };
  }
}

function writeManifestAtomic(manifest) {
  fs.mkdirSync(CACHE_ROOT, { recursive: true });
  manifest.updatedAt = new Date().toISOString();
  const tmpFile = path.join(CACHE_ROOT, `.cache_manifest.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
  fs.renameSync(tmpFile, MANIFEST_PATH);
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" }
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return await res.json();
}

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    redirect: "follow"
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const tmp = `${destPath}.part.${process.pid}`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, destPath);
  return buf.length;
}

function extractZip(zipPath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  try {
    execFileSync("unzip", ["-o", "-q", zipPath, "-d", outDir], { stdio: "pipe" });
  } catch {
    execFileSync("python3", ["-m", "zipfile", "-e", zipPath, outDir], { stdio: "pipe" });
  }
}

function normalizePolyhavenType(t) {
  if (t === 0 || t === "hdris" || t === "hdri") return "hdri";
  if (t === 1 || t === "textures" || t === "texture") return "texture";
  if (t === 2 || t === "models" || t === "model") return "model";
  return "other";
}

function scoreMatch(tokens, haystackParts) {
  if (tokens.length === 0) return 1;
  const hay = haystackParts.join(" ").toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (!tok) continue;
    if (hay.includes(tok)) {
      score += 2;
      if (hay.startsWith(tok) || hay.includes(` ${tok}`)) score += 1;
    } else {
      return 0;
    }
  }
  return score;
}

async function searchPolyhaven(type, q, limit) {
  const typeParam =
    type === "texture" ? "textures" : type === "model" ? "models" : type === "hdri" ? "hdris" : null;
  const url = typeParam
    ? `https://api.polyhaven.com/assets?type=${encodeURIComponent(typeParam)}`
    : "https://api.polyhaven.com/assets";
  const catalog = await fetchJson(url);
  const tokens = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];

  for (const [id, info] of Object.entries(catalog)) {
    const assetType = normalizePolyhavenType(info.type);
    if (type !== "all" && assetType !== type) continue;
    const score = scoreMatch(tokens, [
      id,
      info.name || "",
      ...(info.categories || []),
      ...(info.tags || [])
    ]);
    if (score > 0) {
      hits.push({
        source: "polyhaven",
        id,
        type: assetType,
        name: info.name || id,
        categories: info.categories || [],
        tags: (info.tags || []).slice(0, 8),
        license: "CC0",
        downloads: info.download_count || 0,
        score
      });
    }
  }
  hits.sort((a, b) => b.score - a.score || b.downloads - a.downloads);
  return hits.slice(0, limit);
}

function normalizeAmbientCgType(dataType) {
  const s = String(dataType || "").toLowerCase();
  if (s === "material" || s === "substance") return "texture";
  if (s === "3dmodel") return "model";
  if (s === "hdri") return "hdri";
  return s || "other";
}

async function searchAmbientCg(type, q, limit) {
  const typeParam =
    type === "texture" ? "Material" : type === "model" ? "3DModel" : type === "hdri" ? "HDRI" : "";
  const params = new URLSearchParams({
    limit: String(Math.min(50, Math.max(limit * 2, 10))),
    include: "tagData,displayData"
  });
  if (typeParam) params.set("type", typeParam);
  if (q.trim()) params.set("q", q.trim().split(/\s+/).join(","));

  const url = `https://ambientcg.com/api/v2/full_json?${params.toString()}`;
  const data = await fetchJson(url);
  const list = Array.isArray(data.foundAssets) ? data.foundAssets : [];
  return list.slice(0, limit).map((a) => ({
    source: "ambientcg",
    id: a.assetId,
    type: normalizeAmbientCgType(a.dataType),
    name: a.displayName || a.assetId,
    categories: a.displayCategory ? [a.displayCategory] : [],
    tags: Array.isArray(a.tags) ? a.tags.slice(0, 8) : [],
    license: "CC0",
    downloads: Number(a.downloadCount || 0)
  }));
}

function pickBestResolution(availableKeys, requestedRes) {
  const order = [requestedRes, "1k", "2k", "4k", "8k"].map((s) => s.toLowerCase());
  const lowerMap = new Map(availableKeys.map((k) => [k.toLowerCase(), k]));
  for (const cand of order) {
    if (lowerMap.has(cand)) return lowerMap.get(cand);
  }
  return availableKeys[0] || null;
}

function safeSubPath(baseDir, relPath) {
  const cleanRel = String(relPath).replace(/^\/+/, "");
  const resolved = path.resolve(baseDir, cleanRel);
  const rel = path.relative(baseDir, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Unsafe relative archive/include path blocked: ${relPath}`);
  }
  return resolved;
}

function toMountUrl(absPath) {
  const rel = path.relative(ASSETS_ROOT, absPath).split(path.sep).join("/");
  return `/__skill_assets__/${rel}`;
}

async function fetchFromPolyhaven(opts, destDir) {
  const info = await fetchJson(`https://api.polyhaven.com/info/${encodeURIComponent(opts.id)}`);
  const files = await fetchJson(`https://api.polyhaven.com/files/${encodeURIComponent(opts.id)}`);
  const assetType = opts.type && opts.type !== "all" ? opts.type : normalizePolyhavenType(info.type);

  const downloadedFiles = {};
  const localFiles = {};
  let resolvedRes = opts.res;

  if (assetType === "hdri" && files.hdri) {
    const resKey = pickBestResolution(Object.keys(files.hdri || {}), opts.res);
    if (!resKey) throw new Error(`No HDRI resolutions found for polyhaven:${opts.id}`);
    resolvedRes = resKey.toLowerCase();
    const formats = files.hdri[resKey];
    const fmt = formats.hdr ? "hdr" : formats.exr ? "exr" : Object.keys(formats)[0];
    const entry = formats[fmt];
    const fileName = path.basename(new URL(entry.url).pathname) || `${opts.id}_${resKey}.${fmt}`;
    const destPath = safeSubPath(destDir, fileName);
    await downloadFile(entry.url, destPath);
    downloadedFiles.hdri = toMountUrl(destPath);
    localFiles.hdri = destPath;
    return { type: "hdri", resolution: resolvedRes, name: info.name || opts.id, files: downloadedFiles, localFiles };
  }

  if (assetType === "model" && files.gltf) {
    const resKey = pickBestResolution(Object.keys(files.gltf || {}), opts.res);
    if (!resKey) throw new Error(`No glTF/GLB resolutions found for polyhaven:${opts.id}`);
    resolvedRes = resKey.toLowerCase();
    const resObj = files.gltf[resKey];
    const containerKey = resObj.glb ? "glb" : resObj.gltf ? "gltf" : Object.keys(resObj)[0];
    const entry = resObj[containerKey];
    const mainName = path.basename(new URL(entry.url).pathname) || `${opts.id}_${resKey}.${containerKey}`;
    const mainPath = safeSubPath(destDir, mainName);
    await downloadFile(entry.url, mainPath);

    if (entry.include && typeof entry.include === "object") {
      for (const [relPath, inc] of Object.entries(entry.include)) {
        if (!inc?.url) continue;
        const incDest = safeSubPath(destDir, relPath);
        await downloadFile(inc.url, incDest);
      }
    }
    downloadedFiles.model = toMountUrl(mainPath);
    localFiles.model = mainPath;
    return { type: "model", resolution: resolvedRes, name: info.name || opts.id, files: downloadedFiles, localFiles };
  }

  // Texture (PBR material maps)
  const mapMapping = [
    ["map", ["Diffuse", "diff", "albedo", "col"]],
    ["normalMap", ["nor_gl", "NormalGL"]],
    ["normalMapDx", ["nor_dx", "NormalDX"]],
    ["roughnessMap", ["Rough", "rough", "roughness"]],
    ["aoMap", ["AO", "ao"]],
    ["displacementMap", ["Displacement", "disp", "height"]],
    ["metalnessMap", ["Metalness", "metal", "metallic"]],
    ["armMap", ["arm", "ARM"]]
  ];

  const fmtPreference = opts.format === "png" ? ["png", "jpg", "jpeg"] : ["jpg", "jpeg", "png"];
  for (const [normKey, apiKeys] of mapMapping) {
    if (normKey === "normalMapDx" && downloadedFiles.normalMap) continue;
    const foundKey = apiKeys.find((k) => files[k] && typeof files[k] === "object");
    if (!foundKey) continue;
    const mapTree = files[foundKey];
    const resKey = pickBestResolution(Object.keys(mapTree), opts.res);
    if (!resKey) continue;
    resolvedRes = resKey.toLowerCase();
    const fmtTree = mapTree[resKey];
    const chosenFmt = fmtPreference.find((f) => fmtTree[f]?.url) || Object.keys(fmtTree).find((f) => fmtTree[f]?.url);
    if (!chosenFmt) continue;
    const entry = fmtTree[chosenFmt];
    const fileName = path.basename(new URL(entry.url).pathname) || `${opts.id}_${foundKey}_${resKey}.${chosenFmt}`;
    const destPath = safeSubPath(destDir, fileName);
    await downloadFile(entry.url, destPath);
    downloadedFiles[normKey] = toMountUrl(destPath);
    localFiles[normKey] = destPath;
  }

  if (Object.keys(downloadedFiles).length === 0) {
    throw new Error(`Could not find downloadable PBR maps for polyhaven:${opts.id}`);
  }
  return { type: "texture", resolution: resolvedRes, name: info.name || opts.id, files: downloadedFiles, localFiles };
}

function classifyExtractedMaps(dir) {
  const all = [];
  function walk(cur) {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) walk(full);
      else all.push(full);
    }
  }
  walk(dir);

  const files = {};
  const localFiles = {};
  const rules = [
    ["map", /_(Color|Albedo|Diffuse)\.(png|jpg|jpeg|webp)$/i],
    ["normalMap", /_NormalGL\.(png|jpg|jpeg|webp)$/i],
    ["normalMapDx", /_NormalDX\.(png|jpg|jpeg|webp)$/i],
    ["roughnessMap", /_Roughness\.(png|jpg|jpeg|webp)$/i],
    ["aoMap", /_(AmbientOcclusion|AO)\.(png|jpg|jpeg|webp)$/i],
    ["displacementMap", /_(Displacement|Height)\.(png|jpg|jpeg|webp)$/i],
    ["metalnessMap", /_Metalness\.(png|jpg|jpeg|webp)$/i],
    ["alphaMap", /_Opacity\.(png|jpg|jpeg|webp)$/i]
  ];

  for (const fp of all) {
    const base = path.basename(fp);
    for (const [key, rx] of rules) {
      if (rx.test(base) && !files[key]) {
        files[key] = toMountUrl(fp);
        localFiles[key] = fp;
      }
    }
    if (/\.(glb|gltf)$/i.test(base) && !files.model) {
      files.model = toMountUrl(fp);
      localFiles.model = fp;
    }
    if (/\.(hdr|exr)$/i.test(base) && !files.hdri) {
      files.hdri = toMountUrl(fp);
      localFiles.hdri = fp;
    }
  }
  if (files.normalMap && files.normalMapDx) {
    delete files.normalMapDx;
    delete localFiles.normalMapDx;
  }
  return { files, localFiles };
}

async function fetchFromAmbientCg(opts, destDir) {
  const url = `https://ambientcg.com/api/v2/full_json?id=${encodeURIComponent(opts.id)}&include=downloadData,tagData,displayData`;
  const data = await fetchJson(url);
  const asset = data.foundAssets?.[0];
  if (!asset) {
    throw new Error(`Asset not found on ambientCG: ${opts.id}`);
  }
  const assetType = normalizeAmbientCgType(asset.dataType);
  const categories = asset.downloadFolders?.default?.downloadFiletypeCategories || {};

  // Check direct glb/gltf or zip
  const zipDownloads = categories.zip?.downloads || [];
  const glbDownloads = categories.glb?.downloads || [];
  const hdrDownloads = categories.hdr?.downloads || categories.exr?.downloads || [];

  const resUpper = opts.res.toUpperCase();
  const fmtUpper = opts.format.toUpperCase();

  if (assetType === "model" && glbDownloads.length > 0) {
    const pick =
      glbDownloads.find((d) => String(d.attribute || "").toUpperCase().includes(resUpper)) ||
      glbDownloads[0];
    const dlUrl = pick.downloadLink || pick.rawLink;
    const destPath = safeSubPath(destDir, `${opts.id}_${opts.res}.glb`);
    await downloadFile(dlUrl, destPath);
    return {
      type: "model",
      resolution: opts.res,
      name: asset.displayName || opts.id,
      files: { model: toMountUrl(destPath) },
      localFiles: { model: destPath }
    };
  }

  if (assetType === "hdri" && hdrDownloads.length > 0) {
    const pick =
      hdrDownloads.find((d) => String(d.attribute || "").toUpperCase().includes(resUpper)) ||
      hdrDownloads[0];
    const dlUrl = pick.downloadLink || pick.rawLink;
    const ext = String(pick.filetype || "hdr").toLowerCase().includes("exr") ? "exr" : "hdr";
    const destPath = safeSubPath(destDir, `${opts.id}_${opts.res}.${ext}`);
    await downloadFile(dlUrl, destPath);
    return {
      type: "hdri",
      resolution: opts.res,
      name: asset.displayName || opts.id,
      files: { hdri: toMountUrl(destPath) },
      localFiles: { hdri: destPath }
    };
  }

  if (zipDownloads.length > 0) {
    const preferredTags = [
      `${resUpper}-${fmtUpper}`,
      `${resUpper}-JPG`,
      `${resUpper}-PNG`,
      "1K-JPG",
      "2K-JPG",
      "1K-PNG",
      "2K-PNG"
    ];
    let pick = null;
    for (const tag of preferredTags) {
      pick = zipDownloads.find((d) => String(d.attribute || "").toUpperCase() === tag);
      if (pick) break;
    }
    if (!pick) {
      pick = zipDownloads.find((d) => String(d.attribute || "").toUpperCase().includes(resUpper)) || zipDownloads[0];
    }
    const dlUrl = pick.downloadLink || pick.rawLink;
    const tmpZip = path.join(destDir, `_archive_${process.pid}.zip`);
    await downloadFile(dlUrl, tmpZip);
    extractZip(tmpZip, destDir);
    fs.rmSync(tmpZip, { force: true });

    const { files, localFiles } = classifyExtractedMaps(destDir);
    if (Object.keys(files).length === 0) {
      throw new Error(`Extracted archive for ambientcg:${opts.id} had no recognized PBR/model/HDRI files.`);
    }
    return {
      type: assetType,
      resolution: String(pick.attribute || opts.res).split("-")[0].toLowerCase(),
      name: asset.displayName || opts.id,
      files,
      localFiles
    };
  }

  throw new Error(`No supported download archives found for ambientcg:${opts.id}`);
}

async function runSearch(opts) {
  const tasks = [];
  if (opts.source === "all" || opts.source === "polyhaven") {
    tasks.push(searchPolyhaven(opts.type, opts.q, opts.limit).catch((err) => ({ error: `polyhaven: ${err.message}` })));
  }
  if (opts.source === "all" || opts.source === "ambientcg") {
    tasks.push(searchAmbientCg(opts.type, opts.q, opts.limit).catch((err) => ({ error: `ambientcg: ${err.message}` })));
  }
  const chunks = await Promise.all(tasks);
  const warnings = chunks.filter((c) => c && !Array.isArray(c) && c.error).map((c) => c.error);
  const results = chunks.filter(Array.isArray).flat().slice(0, opts.limit * 2);

  if (opts.json) {
    console.log(JSON.stringify({ license: "CC0", query: opts.q, type: opts.type, results, warnings }, null, 2));
    return;
  }

  if (warnings.length > 0) {
    for (const w of warnings) console.warn(`[warn] ${w}`);
  }
  if (results.length === 0) {
    console.log(`No CC0 assets matched query "${opts.q}" (type=${opts.type}).`);
    return;
  }
  console.log(`Found ${results.length} CC0 Public Domain asset(s) for "${opts.q}":`);
  for (const r of results) {
    console.log(
      `  [${r.source}] ${r.id} (${r.type}) — ${r.name} | license=${r.license} | tags=${(r.tags || []).slice(0, 4).join(", ")}`
    );
  }
}

async function runFetch(opts) {
  if (!opts.id) throw new Error("--id is required for fetch.");
  if (opts.source !== "polyhaven" && opts.source !== "ambientcg") {
    throw new Error("--source must be 'polyhaven' or 'ambientcg' for fetch.");
  }
  fs.mkdirSync(CACHE_ROOT, { recursive: true });

  const safeId = opts.id.replace(/[^a-zA-Z0-9._-]/g, "_");
  const cacheKey = `${opts.source}:${opts.id}:${opts.res}`;
  const folderName = `${opts.source}_${safeId}_${opts.res}`;
  const finalDir = path.join(CACHE_ROOT, folderName);
  const assetLock = path.join(CACHE_ROOT, `.asset_${folderName}.lock`);
  const manifestLock = path.join(CACHE_ROOT, ".manifest.lock");

  const result = await withDirLockAsync(assetLock, async () => {
    if (!opts.force) {
      const existing = withDirLock(manifestLock, () => readManifest().assets[cacheKey]);
      if (existing && fs.existsSync(path.join(ASSETS_ROOT, existing.dir || ""))) {
        return { cached: true, entry: existing };
      }
    }

    const stageDir = path.join(CACHE_ROOT, `.tmp_${folderName}_${process.pid}_${Date.now()}`);
    fs.mkdirSync(stageDir, { recursive: true });
    try {
      const downloaded =
        opts.source === "polyhaven"
          ? await fetchFromPolyhaven(opts, stageDir)
          : await fetchFromAmbientCg(opts, stageDir);

      // Rebase paths from stageDir -> finalDir before moving
      const rewriteFiles = (obj) => {
        const out = {};
        for (const [k, p] of Object.entries(obj)) {
          const relFromStage = path.relative(stageDir, p);
          out[k] = path.join(finalDir, relFromStage);
        }
        return out;
      };
      const finalLocalFiles = rewriteFiles(downloaded.localFiles);
      const finalMountFiles = {};
      for (const [k, absP] of Object.entries(finalLocalFiles)) {
        finalMountFiles[k] = toMountUrl(absP);
      }

      const entry = {
        key: cacheKey,
        source: opts.source,
        id: opts.id,
        name: downloaded.name,
        type: downloaded.type,
        resolution: downloaded.resolution,
        license: "CC0",
        licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
        fetchedAt: new Date().toISOString(),
        dir: `cc0_cache/${folderName}`,
        mountBase: `/__skill_assets__/cc0_cache/${folderName}`,
        files: finalMountFiles,
        localFiles: finalLocalFiles
      };
      fs.writeFileSync(path.join(stageDir, "asset_meta.json"), JSON.stringify(entry, null, 2) + "\n", "utf-8");

      withDirLock(manifestLock, () => {
        if (fs.existsSync(finalDir)) {
          fs.rmSync(finalDir, { recursive: true, force: true });
        }
        fs.renameSync(stageDir, finalDir);
        const manifest = readManifest();
        manifest.assets[cacheKey] = entry;
        writeManifestAtomic(manifest);
      });

      return { cached: false, entry };
    } catch (err) {
      fs.rmSync(stageDir, { recursive: true, force: true });
      throw err;
    }
  });

  console.log(JSON.stringify(result, null, 2));
}

function runList(opts) {
  const manifest = readManifest();
  const entries = Object.values(manifest.assets).filter((e) => opts.type === "all" || e.type === opts.type);
  if (opts.json) {
    console.log(JSON.stringify({ cacheRoot: CACHE_ROOT, assets: entries }, null, 2));
    return;
  }
  if (entries.length === 0) {
    console.log("CC0 asset cache is empty.");
    return;
  }
  console.log(`Cached CC0 assets (${entries.length}) in ${CACHE_ROOT}:`);
  for (const e of entries) {
    console.log(`  [${e.source}] ${e.id} (${e.type}, ${e.resolution}) -> ${e.mountBase} [license=${e.license}]`);
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.cmd === "search") await runSearch(opts);
  else if (opts.cmd === "fetch") await runFetch(opts);
  else if (opts.cmd === "list") runList(opts);
  else {
    printHelp();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err?.stack || err?.message || err);
  process.exit(1);
});
