import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".glsl": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".hdr": "application/octet-stream",
  ".exr": "application/octet-stream",
  ".ktx2": "application/octet-stream",
  ".dds": "application/octet-stream",
  ".tga": "application/octet-stream"
};

/** Resolve CLI binary across standard PATH and Homebrew locations. */
export function resolveBin(name) {
  const extraDirs = ["/opt/homebrew/bin", "/usr/local/bin"];
  const envPath = [...extraDirs, process.env.PATH || ""].filter(Boolean).join(":");
  const check = spawnSync("which", [name], {
    env: { ...process.env, PATH: envPath },
    encoding: "utf-8"
  });
  if (check.status === 0 && check.stdout.trim()) {
    return check.stdout.trim().split("\n")[0];
  }
  throw new Error(`${name} binary not found in PATH, /opt/homebrew/bin, or /usr/local/bin.`);
}

function tryImportPlaywrightFrom(baseDir) {
  try {
    const pwDir = path.join(baseDir, "node_modules", "playwright");
    const entryMjs = path.join(pwDir, "index.mjs");
    const entryJs = path.join(pwDir, "index.js");
    if (fs.existsSync(entryMjs)) return pathToFileURL(entryMjs).href;
    if (fs.existsSync(entryJs)) return pathToFileURL(entryJs).href;
  } catch {
    return null;
  }
  return null;
}

/** Locate Playwright from target dir, ancestors, sibling workspace dirs, or global ESM. */
export async function loadPlaywright(searchStarts) {
  const visited = new Set();
  const candidates = [];

  for (const startDir of searchStarts) {
    let cur = path.resolve(startDir);
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const hit = tryImportPlaywrightFrom(cur);
      if (hit) candidates.push(hit);

      // Also inspect immediate accessible child folders (e.g. sibling Shorts dirs)
      try {
        for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
          if (!ent.isDirectory() || ent.name.startsWith(".") || ent.name === "node_modules") continue;
          const childHit = tryImportPlaywrightFrom(path.join(cur, ent.name));
          if (childHit) candidates.push(childHit);
        }
      } catch {
        // Ignore unreadable parent dirs outside sandbox
      }

      const parent = path.dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }

  for (const href of candidates) {
    try {
      return await import(href);
    } catch {
      // Try next candidate
    }
  }

  try {
    return await import("playwright");
  } catch {
    throw new Error(
      "Could not resolve 'playwright'. Install it in your project or workspace root (npm install playwright)."
    );
  }
}

/** Locate a node_modules package directory from target dir, ancestors, or immediate sibling folders. */
export function findNearestNodePackage(pkgName, searchStarts) {
  const visited = new Set();
  for (const startDir of searchStarts) {
    let cur = path.resolve(startDir);
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const direct = path.join(cur, "node_modules", pkgName);
      if (fs.existsSync(path.join(direct, "package.json"))) return direct;
      try {
        for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
          if (!ent.isDirectory() || ent.name.startsWith(".") || ent.name === "node_modules") continue;
          const childPkg = path.join(cur, ent.name, "node_modules", pkgName);
          if (fs.existsSync(path.join(childPkg, "package.json"))) return childPkg;
        }
      } catch {
        // Ignore unreadable parent dirs outside sandbox
      }
      const parent = path.dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }
  return null;
}

/** Safely map a URL pathname onto rootDir or extraMounts ({ "/__prefix__/": absDir }) without directory traversal. */
export function resolveMountedAsset(rootDir, cleanUrl, extraMounts = {}) {
  for (const [prefix, mountDir] of Object.entries(extraMounts)) {
    if (!mountDir) continue;
    if (cleanUrl.startsWith(prefix)) {
      const subReq = cleanUrl.slice(prefix.length).replace(/^\/+/, "");
      const filePath = path.resolve(mountDir, subReq);
      const rel = path.relative(mountDir, filePath);
      if (
        !rel.startsWith("..") &&
        !path.isAbsolute(rel) &&
        fs.existsSync(filePath) &&
        !fs.statSync(filePath).isDirectory()
      ) {
        return filePath;
      }
      return null;
    }
  }
  return resolveLocalAsset(rootDir, cleanUrl);
}

/** Safely map a URL pathname onto rootDir without directory traversal. */
export function resolveLocalAsset(rootDir, cleanUrl) {
  const relReq = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
  const filePath = path.resolve(rootDir, relReq);
  const relCheck = path.relative(rootDir, filePath);
  if (
    relCheck.startsWith("..") ||
    path.isAbsolute(relCheck) ||
    !fs.existsSync(filePath) ||
    fs.statSync(filePath).isDirectory()
  ) {
    return null;
  }
  return filePath;
}

/** Intercept http://waitwhy.local/* inside Playwright without binding a TCP port. */
export async function mountVirtualRoute(page, rootDir, extraMounts = {}) {
  await page.route("http://waitwhy.local/**", async (route) => {
    const url = new URL(route.request().url());
    const filePath = resolveMountedAsset(rootDir, decodeURIComponent(url.pathname), extraMounts);
    if (!filePath) {
      await route.fulfill({ status: 404, body: "Not found" });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    await route.fulfill({
      status: 200,
      contentType: MIME_TYPES[ext] || "application/octet-stream",
      body: fs.readFileSync(filePath)
    });
  });
}
