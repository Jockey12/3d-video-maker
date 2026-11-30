import * as THREE from "three";
import { EffectComposer } from "/__skill_vendor__/three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "/__skill_vendor__/three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "/__skill_vendor__/three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "/__skill_vendor__/three/examples/jsm/postprocessing/SMAAPass.js";
import { ShaderPass } from "/__skill_vendor__/three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "/__skill_vendor__/three/examples/jsm/postprocessing/OutputPass.js";
import { FXAAShader } from "/__skill_vendor__/three/examples/jsm/shaders/FXAAShader.js";
import { GLTFLoader } from "/__skill_vendor__/three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "/__skill_vendor__/three/examples/jsm/loaders/DRACOLoader.js";

export const LAYOUT_ARCHETYPES = {
  hero_with_deck: {
    name: "hero_with_deck",
    centerY: 608,
    captionSlot: "lower_default",
    zones: {
      top_zone: { x: 64, y: 48, width: 952, height: 192 },
      center_3d: { x: 64, y: 256, width: 952, height: 704 },
      lower_deck: { x: 64, y: 976, width: 952, height: 360 }
    }
  },
  split_compare: {
    name: "split_compare",
    centerY: 504,
    captionSlot: "lower_default",
    zones: {
      top_zone: { x: 64, y: 48, width: 952, height: 172 },
      upper_stage: { x: 64, y: 236, width: 952, height: 536 },
      lower_stage: { x: 64, y: 796, width: 952, height: 540 }
    }
  },
  equation_focus: {
    name: "equation_focus",
    centerY: 946,
    captionSlot: "lower_default",
    zones: {
      top_zone: { x: 64, y: 64, width: 952, height: 476 },
      center_3d: { x: 64, y: 556, width: 952, height: 780 }
    }
  },
  full_bleed_3d: {
    name: "full_bleed_3d",
    centerY: 750,
    captionSlot: "lower_default",
    zones: {
      top_zone: { x: 64, y: 48, width: 952, height: 152 },
      center_3d: { x: 40, y: 160, width: 1000, height: 1180 }
    }
  },
  bento_grid: {
    name: "bento_grid",
    centerY: 504,
    captionSlot: "lower_default",
    zones: {
      top_zone: { x: 64, y: 48, width: 952, height: 172 },
      mid_left: { x: 64, y: 236, width: 460, height: 524 },
      mid_right: { x: 556, y: 236, width: 460, height: 524 },
      lower_deck: { x: 64, y: 784, width: 952, height: 552 }
    }
  }
};

export const ManimEase = {
  clamp01(u) {
    return u < 0 ? 0 : u > 1 ? 1 : u;
  },
  smooth(u) {
    const t = ManimEase.clamp01(u);
    return t * t * t * (10 + t * (-15 + 6 * t));
  },
  rushInto(u) {
    const t = ManimEase.clamp01(u);
    return 2 * ManimEase.smooth(t * 0.5);
  },
  rushFrom(u) {
    const t = ManimEase.clamp01(u);
    return 2 * ManimEase.smooth(0.5 + t * 0.5) - 1;
  },
  thereAndBack(u) {
    const t = ManimEase.clamp01(u);
    return t < 0.5 ? ManimEase.smooth(t * 2) : ManimEase.smooth((1 - t) * 2);
  },
  easeOutBack(u) {
    const t = ManimEase.clamp01(u) - 1;
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * t * t * t + c1 * t * t;
  },
  easeInOutCubic(u) {
    const t = ManimEase.clamp01(u);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
};

/** Compute staggered [0..1] sub-progress for item `index` of `total` (Manim LaggedStart). */
export function staggeredProgress(u, index, total, overlap = 0.5) {
  const n = Math.max(1, total);
  if (n === 1) return ManimEase.clamp01(u);
  const clampedOverlap = Math.max(0, Math.min(0.95, overlap));
  const span = 1 / (1 + (n - 1) * (1 - clampedOverlap));
  const start = index * span * (1 - clampedOverlap);
  return ManimEase.clamp01((u - start) / Math.max(1e-4, span));
}

/** Deterministic analytical underdamped spring response for mechanical impacts & pops. */
export function underdampedSpring(u, { stiffness = 140, damping = 12, mass = 1 } = {}) {
  const t = ManimEase.clamp01(u);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const omega0 = Math.sqrt(stiffness / Math.max(0.05, mass));
  const zeta = Math.min(0.95, Math.max(0.05, damping / (2 * Math.sqrt(stiffness * mass))));
  const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
  const evalAt = (tau) =>
    1 - Math.exp(-zeta * omega0 * tau) * (Math.cos(omegaD * tau) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(omegaD * tau));
  const norm = Math.max(1e-4, evalAt(1.0));
  return evalAt(t) / norm;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toVec3(p) {
  if (p instanceof THREE.Vector3) return p.clone();
  if (Array.isArray(p)) return new THREE.Vector3(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
  return new THREE.Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);
}

/** Ensure `uv1` and `uv2` attributes exist for AO/lightmaps across Three.js revisions. */
export function ensureUv2(geometry) {
  if (!geometry || !geometry.attributes) return geometry;
  const uv = geometry.attributes.uv;
  if (uv) {
    if (!geometry.attributes.uv1) geometry.setAttribute("uv1", uv);
    if (!geometry.attributes.uv2) geometry.setAttribute("uv2", uv);
  }
  return geometry;
}

/** Zero-allocation BufferGeometry morph helper between two matching geometries. */
export function morphGeometryAttributes(geoA, geoB, targetGeo, u, easeFn = ManimEase.smooth) {
  const k = easeFn(ManimEase.clamp01(u));
  const posA = geoA.attributes.position.array;
  const posB = geoB.attributes.position.array;
  const posT = targetGeo.attributes.position.array;
  const len = Math.min(posA.length, posB.length, posT.length);
  for (let i = 0; i < len; i++) {
    posT[i] = posA[i] + (posB[i] - posA[i]) * k;
  }
  targetGeo.attributes.position.needsUpdate = true;

  if (geoA.attributes.normal && geoB.attributes.normal && targetGeo.attributes.normal) {
    const nA = geoA.attributes.normal.array;
    const nB = geoB.attributes.normal.array;
    const nT = targetGeo.attributes.normal.array;
    for (let i = 0; i < len; i += 3) {
      const nx = nA[i] + (nB[i] - nA[i]) * k;
      const ny = nA[i + 1] + (nB[i + 1] - nA[i + 1]) * k;
      const nz = nA[i + 2] + (nB[i + 2] - nA[i + 2]) * k;
      const m = Math.hypot(nx, ny, nz) || 1;
      nT[i] = nx / m;
      nT[i + 1] = ny / m;
      nT[i + 2] = nz / m;
    }
    targetGeo.attributes.normal.needsUpdate = true;
  } else {
    targetGeo.computeVertexNormals();
  }
  return targetGeo;
}

// ============================================================================
// PROCEDURAL PBR TEXTURE FALLBACK & CC0 PBR MATERIAL / MODEL LOADERS
// ============================================================================

function hash2Periodic(ix, iy, period, seed) {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  let h = Math.imul(px, 374761393) ^ Math.imul(py, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileableValueNoise(x, y, period, seed) {
  const gx = x * period;
  const gy = y * period;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const v00 = hash2Periodic(x0, y0, period, seed);
  const v10 = hash2Periodic(x0 + 1, y0, period, seed);
  const v01 = hash2Periodic(x0, y0 + 1, period, seed);
  const v11 = hash2Periodic(x0 + 1, y0 + 1, period, seed);
  return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
}

function tileableFbm(u, v, baseFreq, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileableValueNoise(u, v, Math.round(freq), seed + o * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / Math.max(1e-5, norm);
}

function tileableVoronoi(u, v, cells, seed) {
  const gx = u * cells;
  const gy = v * cells;
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  let d1 = 99;
  let d2 = 99;
  let cellId = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const nx = cx + ox;
      const ny = cy + oy;
      const jx = nx + 0.18 + 0.64 * hash2Periodic(nx, ny, cells, seed);
      const jy = ny + 0.18 + 0.64 * hash2Periodic(nx, ny, cells, seed + 513);
      const d = Math.hypot(gx - jx, gy - jy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        cellId = hash2Periodic(nx, ny, cells, seed + 1021);
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return { d1, d2, edgeDist: d2 - d1, cellId };
}

function configureTexture(tex, { isColor = false, repeat = [1, 1], anisotropy = 8 } = {}) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const rx = Array.isArray(repeat) ? repeat[0] : repeat;
  const ry = Array.isArray(repeat) ? repeat[1] : repeat;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic multi-channel PBR DataTexture generator (offline fallback & synthetic studio materials).
 * Supports "brushed_metal", "cobblestone", "stone", "wood", "grass", "terrain", "soil", "asphalt", "concrete", "fabric".
 */
export function createProceduralPBRMaps(kind = "brushed_metal", options = {}) {
  const size = Math.max(64, Math.min(1024, Number(options.size) || 256));
  const seed = Number(options.seed) || 1337;
  const repeat = options.repeat || [1, 1];
  const normalStrength = Number(options.normalStrength ?? 1.8);
  const k = String(kind || "brushed_metal").toLowerCase();

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);

  const c1 = new THREE.Color(
    options.color ||
      (k.includes("cobble") || k.includes("stone")
        ? "#4B5563"
        : k.includes("wood") || k.includes("timber")
          ? "#6D4C34"
          : k.includes("grass") || k.includes("foliage")
            ? "#2F5E38"
            : k.includes("soil") || k.includes("terrain") || k.includes("gravel")
              ? "#4F463B"
              : k.includes("asphalt")
                ? "#222731"
                : k.includes("concrete")
                  ? "#59606B"
                  : k.includes("fabric")
                    ? "#2B364E"
                    : "#7F8EA3")
  );
  const c2 = new THREE.Color(
    options.secondaryColor ||
      (k.includes("cobble") || k.includes("stone")
        ? "#2A303C"
        : k.includes("wood") || k.includes("timber")
          ? "#3B2618"
          : k.includes("grass") || k.includes("foliage")
            ? "#4A7C44"
            : k.includes("soil") || k.includes("terrain") || k.includes("gravel")
              ? "#302A23"
              : k.includes("asphalt")
                ? "#141820"
                : k.includes("concrete")
                  ? "#3D434D"
                  : k.includes("fabric")
                    ? "#1B2336"
                    : "#475569")
  );

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      let hVal = 0.5;
      let rVal = 0.45;
      let aoVal = 1.0;
      let mixCol = 0.5;

      if (k.includes("cobble") || k.includes("stone") || k.includes("brick")) {
        const vor = tileableVoronoi(u, v, k.includes("brick") ? 6 : 7, seed);
        const mortar = Math.min(1, Math.max(0, (vor.edgeDist - 0.045) / 0.14));
        const bevel = Math.pow(mortar, 0.55);
        const rockNoise = tileableFbm(u, v, 12, 4, seed + 17);
        hVal = bevel * (0.65 + 0.35 * rockNoise);
        aoVal = 0.32 + 0.68 * bevel;
        rVal = 0.55 + (1 - bevel) * 0.32 + (rockNoise - 0.5) * 0.16;
        mixCol = bevel * (0.35 + 0.65 * vor.cellId) * (0.8 + 0.2 * rockNoise);
      } else if (k.includes("wood") || k.includes("timber")) {
        const warp = tileableFbm(u, v, 4, 3, seed) * 0.25;
        const ring = 0.5 + 0.5 * Math.sin((u * 14 + warp * 8) * Math.PI * 2);
        const fiber = tileableFbm(u * 1.0, v * 0.25, 18, 3, seed + 33);
        const plankSeam = Math.min(1, Math.abs(((u * 4) % 1) - 0.5) * 28);
        hVal = (0.35 + 0.4 * ring + 0.25 * fiber) * (0.45 + 0.55 * plankSeam);
        aoVal = 0.5 + 0.5 * plankSeam * (0.7 + 0.3 * ring);
        rVal = 0.48 + (1 - ring) * 0.22 + (1 - plankSeam) * 0.25;
        mixCol = 0.25 + 0.55 * ring + 0.2 * fiber;
      } else if (k.includes("grass") || k.includes("foliage")) {
        const patch = tileableFbm(u, v, 6, 4, seed);
        const blades = tileableFbm(u * 2, v * 2, 24, 3, seed + 55);
        hVal = 0.3 + 0.45 * blades + 0.25 * patch;
        aoVal = 0.55 + 0.45 * blades;
        rVal = 0.68 + (1 - blades) * 0.2;
        mixCol = 0.2 + 0.6 * patch + 0.2 * blades;
      } else if (k.includes("soil") || k.includes("terrain") || k.includes("gravel") || k.includes("asphalt") || k.includes("concrete")) {
        const macro = tileableFbm(u, v, 5, 4, seed);
        const grit = tileableFbm(u, v, 28, 3, seed + 89);
        const vor = k.includes("gravel") ? tileableVoronoi(u, v, 14, seed + 5).edgeDist : 0.5;
        hVal = 0.45 * macro + 0.45 * grit + 0.1 * Math.min(1, vor * 4);
        aoVal = 0.62 + 0.38 * hVal;
        rVal = (k.includes("asphalt") ? 0.68 : 0.62) + (0.5 - grit) * 0.22;
        mixCol = 0.25 + 0.55 * macro + 0.2 * grit;
      } else if (k.includes("fabric")) {
        const wx = 0.5 + 0.5 * Math.sin(u * 48 * Math.PI * 2);
        const wy = 0.5 + 0.5 * Math.sin(v * 48 * Math.PI * 2);
        const weave = Math.max(wx, wy) * 0.7 + tileableFbm(u, v, 8, 2, seed) * 0.3;
        hVal = weave;
        aoVal = 0.65 + 0.35 * weave;
        rVal = 0.72 + (1 - weave) * 0.18;
        mixCol = weave;
      } else {
        // Default: "brushed_metal" / "titanium" / "steel"
        const streak = tileableFbm(u * 0.25, v * 4.0, 24, 4, seed);
        const micro = tileableFbm(u, v, 16, 3, seed + 41);
        hVal = 0.65 * streak + 0.35 * micro;
        aoVal = 0.78 + 0.22 * hVal;
        rVal = (options.roughnessBase ?? 0.28) + (1 - streak) * 0.16;
        mixCol = 0.35 + 0.5 * streak + 0.15 * micro;
      }

      height[idx] = hVal;
      rough[idx] = Math.max(0.06, Math.min(0.98, rVal));
      ao[idx] = Math.max(0.15, Math.min(1.0, aoVal));

      const cr = c2.r + (c1.r - c2.r) * mixCol;
      const cg = c2.g + (c1.g - c2.g) * mixCol;
      const cb = c2.b + (c1.b - c2.b) * mixCol;
      const o = idx * 4;
      albedo[o] = Math.round(Math.max(0, Math.min(1, cr)) * 255);
      albedo[o + 1] = Math.round(Math.max(0, Math.min(1, cg)) * 255);
      albedo[o + 2] = Math.round(Math.max(0, Math.min(1, cb)) * 255);
      albedo[o + 3] = 255;
    }
  }

  const normalBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);
  const aoBytes = new Uint8Array(size * size * 4);
  const dispBytes = new Uint8Array(size * size * 4);

  const hAt = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * normalStrength;
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * normalStrength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1.0);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = 1.0 * invLen;

      const o = idx * 4;
      normalBytes[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normalBytes[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalBytes[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalBytes[o + 3] = 255;

      const rv = Math.round(rough[idx] * 255);
      roughBytes[o] = rv;
      roughBytes[o + 1] = rv;
      roughBytes[o + 2] = rv;
      roughBytes[o + 3] = 255;

      const av = Math.round(ao[idx] * 255);
      aoBytes[o] = av;
      aoBytes[o + 1] = av;
      aoBytes[o + 2] = av;
      aoBytes[o + 3] = 255;

      const dv = Math.round(Math.max(0, Math.min(1, height[idx])) * 255);
      dispBytes[o] = dv;
      dispBytes[o + 1] = dv;
      dispBytes[o + 2] = dv;
      dispBytes[o + 3] = 255;
    }
  }

  const map = configureTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), { isColor: true, repeat });
  const normalMap = configureTexture(new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat), { isColor: false, repeat });
  const roughnessMap = configureTexture(new THREE.DataTexture(roughBytes, size, size, THREE.RGBAFormat), { isColor: false, repeat });
  const aoMap = configureTexture(new THREE.DataTexture(aoBytes, size, size, THREE.RGBAFormat), { isColor: false, repeat });
  const displacementMap = configureTexture(new THREE.DataTexture(dispBytes, size, size, THREE.RGBAFormat), { isColor: false, repeat });

  return { map, normalMap, roughnessMap, aoMap, displacementMap, bumpMap: displacementMap };
}

function applyTriplanarPatch(material, repeatVec = new THREE.Vector2(1, 1)) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTriRepeat = { value: repeatVec };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTriPos;
        varying vec3 vTriNorm;
        varying vec3 vTriCol0;
        varying vec3 vTriCol1;
        varying vec3 vTriCol2;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTriPos = position;
        vTriNorm = normal;
        vTriCol0 = normalMatrix * vec3(1.0, 0.0, 0.0);
        vTriCol1 = normalMatrix * vec3(0.0, 1.0, 0.0);
        vTriCol2 = normalMatrix * vec3(0.0, 0.0, 1.0);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec2 uTriRepeat;
        varying vec3 vTriPos;
        varying vec3 vTriNorm;
        varying vec3 vTriCol0;
        varying vec3 vTriCol1;
        varying vec3 vTriCol2;
        vec3 getTriWeights(vec3 n) {
          vec3 w = pow(abs(normalize(n)) + vec3(1e-4), vec3(4.0));
          return w / max(1e-5, w.x + w.y + w.z);
        }
        vec4 sampleTri(sampler2D tex, vec3 p, vec3 w, vec2 rep) {
          vec4 tx = texture2D(tex, p.zy * rep);
          vec4 ty = texture2D(tex, p.xz * rep);
          vec4 tz = texture2D(tex, p.xy * rep);
          return tx * w.x + ty * w.y + tz * w.z;
        }`
      )
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec3 triW_map = getTriWeights(vTriNorm);
          vec4 sampledDiffuseColor = sampleTri(map, vTriPos, triW_map, uTriRepeat);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec3 triW_r = getTriWeights(vTriNorm);
          vec4 texelRoughness = sampleTri(roughnessMap, vTriPos, triW_r, uTriRepeat);
          roughnessFactor *= texelRoughness.g;
        #endif`
      )
      .replace(
        "#include <aomap_fragment>",
        `#ifdef USE_AOMAP
          vec3 triW_ao = getTriWeights(vTriNorm);
          float aoSample = sampleTri(aoMap, vTriPos, triW_ao, uTriRepeat).r;
          float ambientOcclusion = (aoSample - 1.0) * aoMapIntensity + 1.0;
          reflectedLight.indirectDiffuse *= ambientOcclusion;
          #if defined( USE_CLEARCOAT )
            clearcoatSpecularIndirect *= ambientOcclusion;
          #endif
          #if defined( USE_SHEEN )
            sheenSpecularIndirect *= ambientOcclusion;
          #endif
          #if defined( USE_ENVMAP ) && defined( STANDARD )
            float dotNV = saturate(dot(geometryNormal, geometryViewDir));
            reflectedLight.indirectSpecular *= computeSpecularOcclusion(dotNV, ambientOcclusion, material.roughness);
          #endif
        #endif`
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#ifdef USE_NORMALMAP
          vec3 triW_n = getTriWeights(vTriNorm);
          vec3 objN = normalize(vTriNorm);
          vec3 tnx = texture2D(normalMap, vTriPos.zy * uTriRepeat).xyz * 2.0 - 1.0;
          vec3 tny = texture2D(normalMap, vTriPos.xz * uTriRepeat).xyz * 2.0 - 1.0;
          vec3 tnz = texture2D(normalMap, vTriPos.xy * uTriRepeat).xyz * 2.0 - 1.0;
          tnx.xy *= normalScale;
          tny.xy *= normalScale;
          tnz.xy *= normalScale;
          vec3 nx = vec3(objN.x, tnx.y + objN.y, tnx.x + objN.z);
          vec3 ny = vec3(tny.x + objN.x, objN.y, tny.y + objN.z);
          vec3 nz = vec3(tnz.x + objN.x, tnz.y + objN.y, objN.z);
          vec3 blendedObjN = normalize(nx * triW_n.x + ny * triW_n.y + nz * triW_n.z);
          #ifdef DOUBLE_SIDED
            blendedObjN *= faceDirection;
          #endif
          normal = normalize(vTriCol0 * blendedObjN.x + vTriCol1 * blendedObjN.y + vTriCol2 * blendedObjN.z);
        #elif defined( USE_BUMPMAP )
          normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
        #endif`
      );
  };
  material.customProgramCacheKey = () => `triplanar_pbr_v2`;
}

/**
 * Load a full CC0 PBR material (map, normalMap, roughnessMap, aoMap, bumpMap/displacementMap, metalnessMap)
 * from a cached CC0 folder, asset_meta.json, explicit map dict, or procedural fallback.
 */
export async function loadPBRMaterial(assetPathOrMaps, options = {}) {
  const repeat = options.repeat || [1, 1];
  const rx = Array.isArray(repeat) ? repeat[0] : repeat;
  const ry = Array.isArray(repeat) ? repeat[1] : repeat;
  const anisotropy = options.anisotropy ?? 8;
  const manager = options.manager || THREE.DefaultLoadingManager;
  const fallbackKind = options.fallbackKind || "stone";

  let mapUrls = null;
  let isNormalDx = false;

  if (typeof assetPathOrMaps === "string") {
    if (assetPathOrMaps.startsWith("procedural:")) {
      const kind = assetPathOrMaps.slice("procedural:".length) || fallbackKind;
      mapUrls = createProceduralPBRMaps(kind, { ...options, repeat: [rx, ry] });
    } else {
      const clean = assetPathOrMaps.replace(/\/+$/, "");
      const metaUrl = clean.endsWith(".json") ? clean : `${clean}/asset_meta.json`;
      try {
        const res = await fetch(metaUrl);
        if (res.ok) {
          const meta = await res.json();
          if (meta?.files) {
            mapUrls = { ...meta.files };
            if (!mapUrls.normalMap && mapUrls.normalMapDx) {
              mapUrls.normalMap = mapUrls.normalMapDx;
              isNormalDx = true;
            }
          }
        }
      } catch {
        // Ignore fetch failure; fallback handled below
      }
      if (!mapUrls && /\.(png|jpg|jpeg|webp)$/i.test(clean)) {
        mapUrls = { map: clean };
      }
    }
  } else if (assetPathOrMaps && typeof assetPathOrMaps === "object") {
    mapUrls = { ...assetPathOrMaps };
    if (!mapUrls.normalMap && mapUrls.normalMapDx) {
      mapUrls.normalMap = mapUrls.normalMapDx;
      isNormalDx = true;
    }
  }

  let maps = {};
  const texLoader = new THREE.TextureLoader(manager);
  const loadTex = async (val, isColor) => {
    if (!val) return null;
    if (val.isTexture) return configureTexture(val, { isColor, repeat: [rx, ry], anisotropy });
    if (typeof val === "string") {
      try {
        const tex = await texLoader.loadAsync(val);
        return configureTexture(tex, { isColor, repeat: [rx, ry], anisotropy });
      } catch {
        return null;
      }
    }
    return null;
  };

  if (mapUrls) {
    const [map, normalMap, roughnessMap, aoMap, displacementMap, bumpMap, metalnessMap, armMap, alphaMap] =
      await Promise.all([
        loadTex(mapUrls.map, true),
        loadTex(mapUrls.normalMap, false),
        loadTex(mapUrls.roughnessMap, false),
        loadTex(mapUrls.aoMap, false),
        loadTex(mapUrls.displacementMap, false),
        loadTex(mapUrls.bumpMap, false),
        loadTex(mapUrls.metalnessMap, false),
        loadTex(mapUrls.armMap, false),
        loadTex(mapUrls.alphaMap, false)
      ]);
    maps = {
      map,
      normalMap,
      roughnessMap: roughnessMap || armMap,
      aoMap: aoMap || armMap,
      displacementMap,
      bumpMap,
      metalnessMap: metalnessMap || (options.metalness > 0 ? armMap : null),
      alphaMap
    };
  }

  if (!maps.map && !maps.normalMap && !maps.roughnessMap) {
    maps = createProceduralPBRMaps(fallbackKind, { ...options, repeat: [rx, ry] });
  }

  const matCfg = {
    color: options.color ?? 0xffffff,
    map: maps.map || null,
    normalMap: maps.normalMap || null,
    roughnessMap: maps.roughnessMap || null,
    aoMap: maps.aoMap || null,
    aoMapIntensity: options.aoMapIntensity ?? 1.0,
    bumpMap: maps.bumpMap || null,
    bumpScale: options.bumpScale ?? 0.02,
    displacementMap: options.displacementScale ? maps.displacementMap || null : null,
    displacementScale: options.displacementScale ?? 0.0,
    displacementBias: options.displacementBias ?? -(options.displacementScale ?? 0) * 0.5,
    metalnessMap: maps.metalnessMap || null,
    alphaMap: maps.alphaMap || null,
    roughness: options.roughnessScale ?? options.roughness ?? (maps.roughnessMap ? 1.0 : 0.45),
    metalness: options.metalness ?? (maps.metalnessMap ? 1.0 : 0.0),
    envMapIntensity: options.envMapIntensity ?? 1.0,
    side: options.side ?? THREE.FrontSide
  };

  const ns = Number(options.normalScale ?? 1.0);
  if (matCfg.normalMap) {
    matCfg.normalScale = new THREE.Vector2(ns, isNormalDx ? -ns : ns);
  }

  const usePhysical =
    options.physical ||
    options.clearcoat > 0 ||
    options.transmission > 0 ||
    options.sheen > 0 ||
    options.iridescence > 0;

  let mat;
  if (usePhysical) {
    mat = new THREE.MeshPhysicalMaterial({
      ...matCfg,
      clearcoat: options.clearcoat ?? 0.0,
      clearcoatRoughness: options.clearcoatRoughness ?? 0.18,
      ior: options.ior ?? 1.5,
      transmission: options.transmission ?? 0.0,
      thickness: options.thickness ?? 0.2,
      sheen: options.sheen ?? 0.0,
      sheenRoughness: options.sheenRoughness ?? 0.6,
      sheenColor: new THREE.Color(options.sheenColor ?? 0xffffff)
    });
  } else {
    mat = new THREE.MeshStandardMaterial(matCfg);
  }

  if (options.triplanar) {
    applyTriplanarPatch(mat, new THREE.Vector2(rx, ry));
  }
  return mat;
}

/**
 * Load a cached CC0 .glb/.gltf model via local GLTFLoader + DRACOLoader,
 * normalize scale/pivot, enable shadows, set anisotropy, and return a clean THREE.Group.
 */
export async function loadCC0Model(
  url,
  {
    targetSize = 2.5,
    centerBase = true,
    castShadow = true,
    receiveShadow = true,
    dracoPath = "/__skill_vendor__/three/examples/jsm/libs/draco/gltf/",
    manager = THREE.DefaultLoadingManager,
    envMapIntensity = 1.0,
    anisotropy = 8
  } = {}
) {
  let resolvedUrl = url;
  if (typeof url === "string" && !/\.(glb|gltf)(\?|$)/i.test(url)) {
    const clean = url.replace(/\/+$/, "");
    const metaUrl = clean.endsWith(".json") ? clean : `${clean}/asset_meta.json`;
    const res = await fetch(metaUrl);
    if (res.ok) {
      const meta = await res.json();
      if (meta?.files?.model) resolvedUrl = meta.files.model;
    }
  }

  const loader = new GLTFLoader(manager);
  let draco = null;
  if (dracoPath) {
    draco = new DRACOLoader(manager);
    draco.setDecoderPath(dracoPath);
    loader.setDRACOLoader(draco);
  }

  try {
    const gltf = await loader.loadAsync(resolvedUrl);
    const root = gltf.scene || gltf.scenes?.[0] || new THREE.Group();
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(1e-5, size.x, size.y, size.z);
    const scale = targetSize > 0 ? targetSize / maxDim : 1;

    root.position.set(-center.x * scale, (centerBase ? -box.min.y : -center.y) * scale, -center.z * scale);
    root.scale.setScalar(scale);

    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        ensureUv2(obj.geometry);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if ("envMapIntensity" in m) m.envMapIntensity = envMapIntensity;
          for (const key of ["map", "normalMap", "roughnessMap", "aoMap", "metalnessMap", "emissiveMap"]) {
            if (m[key] && m[key].isTexture) m[key].anisotropy = anisotropy;
          }
        }
      }
    });

    const group = new THREE.Group();
    group.add(root);
    group.userData.cc0Meta = {
      url: resolvedUrl,
      rawSize: size,
      normalizedSize: size.clone().multiplyScalar(scale),
      animations: gltf.animations || []
    };
    return group;
  } finally {
    if (draco) draco.dispose();
  }
}

// ============================================================================
// MECHANICAL & ENVIRONMENTAL CRAFT HELPERS
// ============================================================================

/**
 * Build a multi-part chamfered/beveled mechanical assembly from a 2D shape or point ring,
 * optionally adding machined lathe hub collars, recessed grooves, and socket-cap fasteners.
 */
export function createBeveledProfileMesh(shapeOrPoints, options = {}) {
  const depth = options.depth ?? 0.26;
  const bevelThickness = options.bevelThickness ?? 0.025;
  const bevelSize = options.bevelSize ?? 0.02;
  const bevelSegments = options.bevelSegments ?? 3;
  const curveSegments = options.curveSegments ?? 24;
  const centerZ = options.centerZ !== false;
  const castShadow = options.castShadow !== false;
  const receiveShadow = options.receiveShadow !== false;

  let shape;
  if (shapeOrPoints instanceof THREE.Shape) {
    shape = shapeOrPoints;
  } else {
    const pts = (shapeOrPoints || []).map((p) => (Array.isArray(p) ? new THREE.Vector2(p[0], p[1]) : new THREE.Vector2(p.x, p.y)));
    shape = new THREE.Shape(pts);
    if (options.boreRadius > 0) {
      const hole = new THREE.Path();
      hole.absarc(0, 0, options.boreRadius, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments
  });
  if (centerZ) bodyGeo.translate(0, 0, -depth * 0.5);
  bodyGeo.computeVertexNormals();
  ensureUv2(bodyGeo);

  const mainMat =
    options.material ||
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const trimMat =
    options.trimMaterial ||
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.22 });

  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(bodyGeo, mainMat);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = receiveShadow;
  group.add(bodyMesh);
  group.userData.bodyMesh = bodyMesh;

  const faceZ = (centerZ ? depth * 0.5 : depth) + bevelThickness;
  const backZ = (centerZ ? -depth * 0.5 : 0) - bevelThickness;

  if (options.hubCollar) {
    const hc = typeof options.hubCollar === "object" ? options.hubCollar : {};
    const innerR = hc.innerRadius ?? (options.boreRadius || 0.16);
    const outerR = hc.outerRadius ?? innerR * 1.9;
    const h = hc.height ?? 0.06;
    const ch = Math.min(h * 0.35, (outerR - innerR) * 0.3);
    const profile = [
      new THREE.Vector2(innerR, 0),
      new THREE.Vector2(outerR, 0),
      new THREE.Vector2(outerR, h - ch),
      new THREE.Vector2(outerR - ch, h),
      new THREE.Vector2(innerR + ch * 0.5, h),
      new THREE.Vector2(innerR, h - ch * 0.5),
      new THREE.Vector2(innerR, 0)
    ];
    const collarGeo = ensureUv2(new THREE.LatheGeometry(profile, 36));
    collarGeo.rotateX(Math.PI / 2);
    const frontCollar = new THREE.Mesh(collarGeo, trimMat);
    frontCollar.position.z = faceZ;
    frontCollar.castShadow = castShadow;
    frontCollar.receiveShadow = receiveShadow;

    const backCollar = new THREE.Mesh(collarGeo, trimMat);
    backCollar.rotation.y = Math.PI;
    backCollar.position.z = backZ;
    backCollar.castShadow = castShadow;
    backCollar.receiveShadow = receiveShadow;
    group.add(frontCollar, backCollar);
    group.userData.collars = [frontCollar, backCollar];
  }

  if (options.recessedGroove) {
    const rg = typeof options.recessedGroove === "object" ? options.recessedGroove : {};
    const r = rg.radius ?? (options.boreRadius ? options.boreRadius * 2.5 : 0.65);
    const w = rg.width ?? 0.024;
    const grooveGeo = ensureUv2(new THREE.TorusGeometry(r, w, 12, 48));
    const frontGroove = new THREE.Mesh(grooveGeo, trimMat);
    frontGroove.position.z = faceZ;
    const backGroove = new THREE.Mesh(grooveGeo, trimMat);
    backGroove.position.z = backZ;
    group.add(frontGroove, backGroove);
  }

  if (options.fasteners) {
    const fc = typeof options.fasteners === "object" ? options.fasteners : {};
    const count = fc.count ?? 6;
    const ringR = fc.radius ?? (options.boreRadius ? options.boreRadius * 1.48 : 0.45);
    const headR = fc.headRadius ?? 0.036;
    const headD = fc.headDepth ?? 0.024;
    const boltGeo = ensureUv2(new THREE.CylinderGeometry(headR * 0.86, headR, headD, fc.hex === false ? 14 : 6));
    boltGeo.rotateX(Math.PI / 2);
    const bolts = new THREE.InstancedMesh(boltGeo, trimMat, count * 2);
    bolts.castShadow = castShadow;
    bolts.receiveShadow = receiveShadow;
    const dummy = new THREE.Object3D();
    let ptr = 0;
    for (let side = 0; side < 2; side++) {
      const zPos = side === 0 ? faceZ + headD * 0.45 : backZ - headD * 0.45;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        dummy.position.set(Math.cos(ang) * ringR, Math.sin(ang) * ringR, zPos);
        dummy.rotation.set(0, 0, ang);
        dummy.updateMatrix();
        bolts.setMatrixAt(ptr++, dummy.matrix);
      }
    }
    bolts.instanceMatrix.needsUpdate = true;
    group.add(bolts);
    group.userData.fasteners = bolts;
  }

  return group;
}

/**
 * Create a grounded real-world surface stage (sculpted terrain, cobblestone, grass, track bed, or
 * chamfered studio plinth) with displacement, soft perimeter blend, and contact shadow receiver.
 */
export function createGroundStage(options = {}) {
  const preset = options.preset || "pedestal_plinth";
  const radius = options.radius ?? 10.5;
  const segments = options.segments ?? 96;
  const y = options.y ?? -1.95;
  const displacementScale = options.displacementScale ?? (preset === "pedestal_plinth" ? 0.04 : 0.18);
  const heightFn = typeof options.heightFn === "function" ? options.heightFn : null;
  const group = new THREE.Group();
  group.position.y = y;

  const pbr =
    options.material ||
    (() => {
      const kind =
        preset === "cobblestone"
          ? "cobblestone"
          : preset === "grass"
            ? "grass"
            : preset === "track_bed"
              ? "gravel"
              : preset === "terrain"
                ? "soil"
                : "concrete";
      const maps = createProceduralPBRMaps(kind, { repeat: options.repeat || [4, 4], seed: options.seed || 2048 });
      return new THREE.MeshStandardMaterial({
        color: options.color ?? 0x6b7280,
        ...maps,
        roughness: 0.86,
        metalness: preset === "pedestal_plinth" ? 0.18 : 0.04,
        displacementMap: maps.displacementMap,
        displacementScale
      });
    })();

  // Apply smooth radial edge vignette so terrain/cobblestone ground planes blend cleanly into dark studio background
  if (options.edgeFade !== false && preset !== "pedestal_plinth") {
    const fadeStart = options.fadeStart ?? radius * 0.38;
    const fadeEnd = options.fadeEnd ?? radius * 0.86;
    const voidCol = new THREE.Color(options.voidColor ?? "#070A12");
    const prevCompile = pbr.onBeforeCompile;
    pbr.onBeforeCompile = (shader, renderer) => {
      if (typeof prevCompile === "function") prevCompile.call(pbr, shader, renderer);
      shader.uniforms.uStageVoid = { value: voidCol };
      shader.uniforms.uStageFadeRange = { value: new THREE.Vector2(fadeStart, fadeEnd) };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vStageLocalPos;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStageLocalPos = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uStageVoid;\nuniform vec2 uStageFadeRange;\nvarying vec3 vStageLocalPos;"
        )
        .replace(
          "#include <tonemapping_fragment>",
          `float stageDist = length(vStageLocalPos.xz);
          float stageFade = smoothstep(uStageFadeRange.x, uStageFadeRange.y, stageDist);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uStageVoid, stageFade);
          #include <tonemapping_fragment>`
        );
    };
    pbr.customProgramCacheKey = () => `ground_stage_fade_v1_${preset}`;
  }

  if (preset === "pedestal_plinth") {
    const plinthR = options.plinthRadius ?? Math.min(radius, 4.6);
    const topGeo = ensureUv2(new THREE.CylinderGeometry(plinthR, plinthR * 1.06, 0.34, 72, 1));
    topGeo.translate(0, -0.17, 0);
    const deckMesh = new THREE.Mesh(topGeo, pbr);
    deckMesh.receiveShadow = true;
    deckMesh.castShadow = true;
    group.add(deckMesh);

    if (options.rimBevel !== false) {
      const trimMat =
        options.trimMaterial ||
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
      const rimGeo = ensureUv2(new THREE.TorusGeometry(plinthR * 1.005, 0.032, 16, 84));
      rimGeo.rotateX(Math.PI / 2);
      const rimMesh = new THREE.Mesh(rimGeo, trimMat);
      rimMesh.position.y = -0.01;
      rimMesh.receiveShadow = true;
      group.add(rimMesh);
    }
    group.userData.groundMesh = deckMesh;
  } else {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const rng = mulberry32(options.seed || 9001);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz) / radius;
      let hy = heightFn ? heightFn(vx, vz) : Math.sin(vx * 0.45) * Math.cos(vz * 0.45) * 0.14 + (rng() - 0.5) * 0.025;
      const edgeTaper = Math.max(0, (r - 0.72) / 0.28);
      hy -= edgeTaper * edgeTaper * 1.35;
      pos.setY(i, hy);
    }
    geo.computeVertexNormals();
    ensureUv2(geo);

    const mesh = new THREE.Mesh(geo, pbr);
    mesh.receiveShadow = true;
    group.add(mesh);
    group.userData.groundMesh = mesh;
  }

  if (options.contactShadow !== false) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0, "rgba(3,5,10,0.68)");
    grad.addColorStop(0.55, "rgba(3,5,10,0.28)");
    grad.addColorStop(1, "rgba(3,5,10,0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    const shadowGeo = new THREE.PlaneGeometry(radius * 0.9, radius * 0.9);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.012;
    group.add(shadowDisc);
  }

  group.update = () => {};
  return group;
}

/**
 * Scatter realistic InstancedMesh foliage, grass blades, cobbles, pebbles, or micro-debris
 * with deterministic mulberry32 variation and GPU vertex wind/physics sway.
 */
export function createInstancedScatter(options = {}) {
  const kind = options.kind || "pebbles";
  const count = Math.max(1, options.count ?? 320);
  const seed = options.seed ?? 4201;
  const rng = mulberry32(seed);
  const area = options.area || { shape: "disc", radius: 5.5, innerRadius: 0.4 };
  const heightFn = typeof options.heightFn === "function" ? options.heightFn : null;
  const scaleRange = options.scaleRange || [0.65, 1.35];
  const swayStrength = options.swayStrength ?? (kind === "grass" || kind === "foliage" ? 0.08 : 0.0);
  const swaySpeed = options.swaySpeed ?? 1.8;

  let geo = options.geometry;
  let baseColor = options.color;
  let roughness = 0.8;

  if (!geo) {
    if (kind === "grass") {
      geo = new THREE.PlaneGeometry(0.065, 0.42, 1, 5);
      geo.translate(0, 0.21, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const yNorm = pos.getY(i) / 0.42;
        pos.setX(i, pos.getX(i) * (1 - 0.85 * yNorm * yNorm));
        pos.setZ(i, Math.pow(yNorm, 1.6) * 0.09);
      }
      geo.computeVertexNormals();
      baseColor = baseColor || 0x3b7a47;
      roughness = 0.72;
    } else if (kind === "foliage") {
      geo = new THREE.ConeGeometry(0.14, 0.36, 5, 3);
      geo.translate(0, 0.18, 0);
      baseColor = baseColor || 0x2f6b40;
      roughness = 0.76;
    } else {
      // pebbles / cobbles / debris
      geo = new THREE.IcosahedronGeometry(0.12, kind === "debris" ? 0 : 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const n = 0.78 + 0.44 * hash2Periodic(Math.round(vx * 50), Math.round(vz * 50), 31, seed);
        pos.setXYZ(i, vx * n, vy * (kind === "cobbles" ? 0.55 : 0.72) * n, vz * n);
      }
      geo.computeVertexNormals();
      baseColor = baseColor || 0x4b5563;
      roughness = 0.85;
    }
  }
  ensureUv2(geo);

  const uTime = { value: 0 };
  const mat =
    options.material ||
    new THREE.MeshStandardMaterial({
      color: baseColor ?? 0xffffff,
      roughness,
      metalness: 0.05,
      side: kind === "grass" ? THREE.DoubleSide : THREE.FrontSide
    });

  if (swayStrength > 0) {
    const prevOnBeforeCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (typeof prevOnBeforeCompile === "function") prevOnBeforeCompile.call(mat, shader, renderer);
      shader.uniforms.uTime = uTime;
      shader.uniforms.uSwayStrength = { value: swayStrength };
      shader.uniforms.uSwaySpeed = { value: swaySpeed };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime;
          uniform float uSwayStrength;
          uniform float uSwaySpeed;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            float phase = instOrigin.x * 0.9 + instOrigin.z * 0.7;
          #else
            float phase = 0.0;
          #endif
          float hFactor = clamp(position.y * 2.4, 0.0, 1.0);
          transformed.x += sin(uTime * uSwaySpeed + phase) * uSwayStrength * hFactor * hFactor;
          transformed.z += cos(uTime * uSwaySpeed * 0.8 + phase * 1.3) * uSwayStrength * 0.6 * hFactor * hFactor;`
        );
    };
  }

  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = options.castShadow !== false;
  inst.receiveShadow = options.receiveShadow !== false;

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const baseC = new THREE.Color(baseColor ?? 0xffffff);
  const colorVar = options.colorVariation ?? 0.16;

  for (let i = 0; i < count; i++) {
    let x = 0;
    let z = 0;
    if (area.shape === "rect") {
      x = (rng() - 0.5) * (area.width ?? 10);
      z = (rng() - 0.5) * (area.depth ?? 10);
    } else {
      const rIn = area.innerRadius ?? 0;
      const rOut = area.radius ?? 5.5;
      const rad = Math.sqrt(rng() * (rOut * rOut - rIn * rIn) + rIn * rIn);
      const ang = rng() * Math.PI * 2;
      x = Math.cos(ang) * rad;
      z = Math.sin(ang) * rad;
    }
    const y = (options.baseY ?? 0) + (heightFn ? heightFn(x, z) : 0);
    const s = scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]);
    dummy.position.set(x, y, z);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    dummy.scale.set(s * (0.85 + rng() * 0.3), s * (0.85 + rng() * 0.3), s * (0.85 + rng() * 0.3));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    c.copy(baseC).offsetHSL((rng() - 0.5) * 0.04, (rng() - 0.5) * colorVar, (rng() - 0.5) * colorVar);
    inst.setColorAt(i, c);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.add(inst);
  group.userData.instancedMesh = inst;
  group.update = (t) => {
    uTime.value = t;
  };
  return group;
}

// ============================================================================
// STUDIO ENVIRONMENT (PMREM IBL + SHADOWS) & ANTI-ALIASED COMPOSER
// ============================================================================

function buildStudioLightTentScene(options = {}) {
  const tent = new THREE.Scene();
  tent.background = new THREE.Color(0x060911);

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const addSoftbox = (pos, scale, colorHex, intensity) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], 1);
    m.lookAt(0, 0, 0);
    tent.add(m);
  };

  // Overhead cool studio fill canopy
  addSoftbox([0, 12, 0], [18, 18], options.hemiSkyColor ?? 0xa5c4ff, 2.2);
  // Warm key softbox (front-top-right)
  addSoftbox([7, 8, 9], [7, 7], options.keyColor ?? 0xfff4e0, 5.2);
  // Subtle neutral-cool fill card (front-left)
  addSoftbox([-9, 3, 7], [6, 8], 0xcbd5e1, 1.8);
  // Crisp cyan & coral rim reflector strips for metallic bevel edge separation
  addSoftbox([9, 3, -7], [5, 10], options.rimRightColor ?? 0x38bdf8, 4.4);
  addSoftbox([-9, 2.5, -7], [5, 10], options.rimLeftColor ?? 0xff4d5a, 3.8);
  // Dark studio floor bounce
  addSoftbox([0, -10, 0], [18, 18], 0x101624, 0.7);
  return tent;
}

/**
 * Configure PMREM IBL (from cached CC0 .hdr/.exr or procedural studio light-tent),
 * PCFShadowMap, ACESFilmicToneMapping, and calibrated 3-point + opposing rim rig.
 */
export async function createStudioEnvironment(renderer, scene, options = {}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure ?? 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  let envRT = null;
  let resolvedHdrUrl = options.hdrUrl || null;
  if (typeof resolvedHdrUrl === "string" && !/\.(hdr|exr)(\?|$)/i.test(resolvedHdrUrl)) {
    try {
      const clean = resolvedHdrUrl.replace(/\/+$/, "");
      const metaRes = await fetch(clean.endsWith(".json") ? clean : `${clean}/asset_meta.json`);
      if (metaRes.ok) {
        const meta = await metaRes.json();
        if (meta?.files?.hdri) resolvedHdrUrl = meta.files.hdri;
      }
    } catch {
      resolvedHdrUrl = null;
    }
  }

  if (resolvedHdrUrl) {
    try {
      const manager = options.manager || THREE.DefaultLoadingManager;
      const isExr = /\.exr(\?|$)/i.test(resolvedHdrUrl);
      let loader;
      if (isExr) {
        const { EXRLoader } = await import("/__skill_vendor__/three/examples/jsm/loaders/EXRLoader.js");
        loader = new EXRLoader(manager);
      } else if (Number(THREE.REVISION) >= 180) {
        const { HDRLoader } = await import("/__skill_vendor__/three/examples/jsm/loaders/HDRLoader.js");
        loader = new HDRLoader(manager);
      } else {
        const { RGBELoader } = await import("/__skill_vendor__/three/examples/jsm/loaders/RGBELoader.js");
        loader = new RGBELoader(manager);
      }
      const hdrTex = await loader.loadAsync(resolvedHdrUrl);
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      envRT = pmrem.fromEquirectangular(hdrTex);
      hdrTex.dispose();
    } catch {
      envRT = null;
    }
  }

  if (!envRT) {
    const tentScene = buildStudioLightTentScene(options);
    envRT = pmrem.fromScene(tentScene, 0.035);
    tentScene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  }
  pmrem.dispose();

  scene.environment = envRT.texture;
  scene.environmentIntensity = options.intensity ?? 1.0;

  const lights = {};
  if (options.addLights !== false) {
    const hemi = new THREE.HemisphereLight(
      options.hemiSkyColor ?? 0xa5c4ff,
      options.hemiGroundColor ?? 0x101624,
      options.hemiIntensity ?? 0.65
    );
    scene.add(hemi);
    lights.hemi = hemi;

    const key = new THREE.DirectionalLight(options.keyColor ?? 0xfff6ea, options.keyIntensity ?? 2.1);
    const kp = options.keyPosition || [4.5, 8.5, 6.5];
    key.position.set(kp[0], kp[1], kp[2]);
    key.castShadow = options.castShadow !== false;
    const smSize = options.shadowMapSize ?? 1024;
    const sb = options.shadowBounds ?? 8;
    key.shadow.mapSize.set(smSize, smSize);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 32;
    key.shadow.camera.left = -sb;
    key.shadow.camera.right = sb;
    key.shadow.camera.top = sb;
    key.shadow.camera.bottom = -sb;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    scene.add(key);
    lights.key = key;

    const rimLeft = new THREE.DirectionalLight(options.rimLeftColor ?? 0xff4d5a, options.rimLeftIntensity ?? 1.2);
    rimLeft.position.set(-6.5, 2.8, -4.5);
    scene.add(rimLeft);
    lights.rimLeft = rimLeft;

    const rimRight = new THREE.DirectionalLight(options.rimRightColor ?? 0x38bdf8, options.rimRightIntensity ?? 1.3);
    rimRight.position.set(6.5, 2.2, -4.5);
    scene.add(rimRight);
    lights.rimRight = rimRight;
  }

  return {
    envTexture: envRT.texture,
    lights,
    dispose() {
      envRT.dispose();
    }
  };
}

const OUTDOOR_LIGHTING_PRESETS = {
  daylight: {
    zenithColor: 0x2563eb,
    horizonColor: 0xc8e4ff,
    groundColor: 0x5c5346,
    sunColor: 0xfff5e4,
    sunIntensity: 3.1,
    sunElevationDeg: 42,
    sunAzimuthDeg: 38,
    hemiSky: 0x9bd0ff,
    hemiGround: 0x4d4538,
    hemiIntensity: 1.05,
    bounceColor: 0xdbeafe,
    bounceIntensity: 0.45,
    fogColor: 0xcbe3fa,
    fogDensity: 0.011,
    exposure: 1.02
  },
  golden_hour: {
    zenithColor: 0x1e3a6e,
    horizonColor: 0xf7b277,
    groundColor: 0x4a3b31,
    sunColor: 0xffb36b,
    sunIntensity: 3.4,
    sunElevationDeg: 14,
    sunAzimuthDeg: 52,
    hemiSky: 0xffcda3,
    hemiGround: 0x3b2f2a,
    hemiIntensity: 0.9,
    bounceColor: 0x93c5fd,
    bounceIntensity: 0.38,
    fogColor: 0xeac29e,
    fogDensity: 0.013,
    exposure: 1.05
  },
  overcast: {
    zenithColor: 0x64748b,
    horizonColor: 0xcbd5e1,
    groundColor: 0x474b52,
    sunColor: 0xf1f5f9,
    sunIntensity: 1.65,
    sunElevationDeg: 58,
    sunAzimuthDeg: 25,
    hemiSky: 0xdbeafe,
    hemiGround: 0x475569,
    hemiIntensity: 1.35,
    bounceColor: 0xe2e8f0,
    bounceIntensity: 0.5,
    fogColor: 0xcbd5e1,
    fogDensity: 0.014,
    exposure: 1.0
  }
};

function createOutdoorSkyDomeMaterial(cfg, sunDir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(cfg.zenithColor) },
      uHorizon: { value: new THREE.Color(cfg.horizonColor) },
      uGround: { value: new THREE.Color(cfg.groundColor) },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
      uShowClouds: { value: cfg.clouds === false ? 0.0 : 1.0 }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uShowClouds;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * vnoise(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        float skyMix = pow(clamp(h, 0.0, 1.0), 0.52);
        vec3 sky = mix(uHorizon, uZenith, skyMix);
        if (h < 0.0) {
          sky = mix(uHorizon, uGround, pow(clamp(-h * 3.0, 0.0, 1.0), 0.65));
        }
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float mieGlow = pow(sunCos, 10.0) * 0.38 + pow(sunCos, 180.0) * 0.9;
        sky += uSunColor * mieGlow * smoothstep(-0.1, 0.15, h);

        if (uShowClouds > 0.5 && h > 0.03) {
          vec2 cloudUv = d.xz / (h + 0.18) * 1.35 + vec2(uTime * 0.015, uTime * 0.006);
          float n = fbm(cloudUv);
          float cloudMask = smoothstep(0.50, 0.78, n) * smoothstep(0.03, 0.22, h) * 0.42;
          vec3 cloudCol = mix(vec3(0.95, 0.97, 1.0), uSunColor, 0.22 * pow(sunCos, 3.0));
          sky = mix(sky, cloudCol, cloudMask);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
}

/**
 * Configure realistic outdoor sunlight, sky dome, atmospheric fog, and PMREM sky IBL.
 * Presets: "daylight" | "golden_hour" | "overcast". Supports optional CC0 HDRI via `hdrUrl`.
 */
export async function createOutdoorEnvironment(renderer, scene, options = {}) {
  const presetKey = options.preset && OUTDOOR_LIGHTING_PRESETS[options.preset] ? options.preset : "daylight";
  const cfg = { ...OUTDOOR_LIGHTING_PRESETS[presetKey], ...options };

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const elev = THREE.MathUtils.degToRad(cfg.sunElevationDeg);
  const azim = THREE.MathUtils.degToRad(cfg.sunAzimuthDeg);
  const sunDir = new THREE.Vector3(
    Math.cos(elev) * Math.sin(azim),
    Math.sin(elev),
    Math.cos(elev) * Math.cos(azim)
  ).normalize();

  const skyMat = createOutdoorSkyDomeMaterial(cfg, sunDir);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), skyMat);
  skyDome.frustumCulled = false;
  if (options.addSkyDome !== false && scene) {
    scene.add(skyDome);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = null;

  if (options.hdrUrl) {
    const hdrEnv = await createStudioEnvironment(renderer, new THREE.Scene(), {
      hdrUrl: options.hdrUrl,
      addLights: false,
      manager: options.manager
    });
    if (hdrEnv?.envTexture) {
      scene.environment = hdrEnv.envTexture;
      scene.environmentIntensity = options.intensity ?? 1.0;
    }
  }

  if (!scene.environment) {
    const iblScene = new THREE.Scene();
    const iblDome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), skyMat);
    iblScene.add(iblDome);
    envRT = pmrem.fromScene(iblScene, 0.04);
    iblDome.geometry.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = options.intensity ?? 1.0;
  }
  pmrem.dispose();

  if (options.fog !== false && scene) {
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
  }

  const lights = {};
  if (options.addLights !== false && scene) {
    const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
    scene.add(hemi);
    lights.hemi = hemi;

    const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
    sun.position.copy(sunDir).multiplyScalar(22);
    sun.castShadow = options.castShadow !== false;
    const smSize = options.shadowMapSize ?? 2048;
    const sb = options.shadowBounds ?? 14;
    sun.shadow.mapSize.set(smSize, smSize);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 55;
    sun.shadow.camera.left = -sb;
    sun.shadow.camera.right = sb;
    sun.shadow.camera.top = sb;
    sun.shadow.camera.bottom = -sb;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    lights.sun = sun;
    lights.key = sun;

    const skyFill = new THREE.DirectionalLight(cfg.bounceColor, cfg.bounceIntensity);
    skyFill.position.set(-sunDir.x * 12, 6, -sunDir.z * 12);
    scene.add(skyFill);
    lights.skyFill = skyFill;
  }

  return {
    envTexture: scene.environment,
    skyDome,
    sunDir,
    lights,
    update(t) {
      skyMat.uniforms.uTime.value = t;
    },
    dispose() {
      if (envRT) envRT.dispose();
      skyDome.geometry.dispose();
      skyMat.dispose();
    }
  };
}

/**
 * Headless-ANGLE-safe HalfFloat EffectComposer (`samples: 0`) chaining:
 * RenderPass -> UnrealBloomPass (threshold >= 0.85, strength <= 0.40) -> SMAAPass (or FXAA after OutputPass) -> OutputPass.
 */
export function createStudioComposer(renderer, scene, camera, options = {}) {
  const width = options.width ?? 1080;
  const height = options.height ?? 1920;
  const aaMode = (options.aa || "smaa").toLowerCase();
  const manager = options.manager || THREE.DefaultLoadingManager;

  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 0
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomStrength = Math.max(0, Math.min(0.4, options.bloomStrength ?? 0.3));
  const bloomRadius = Math.max(0, Math.min(1.0, options.bloomRadius ?? 0.4));
  const bloomThreshold = Math.max(0.85, options.bloomThreshold ?? 0.88);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), bloomStrength, bloomRadius, bloomThreshold);
  composer.addPass(bloomPass);

  let aaPass = null;
  let readyPromise = Promise.resolve();

  if (aaMode === "smaa") {
    const smaa = new SMAAPass(width, height);
    if (typeof smaa.setSize === "function") smaa.setSize(width, height);
    composer.addPass(smaa);
    aaPass = smaa;

    const waitTexImg = (tex, label) =>
      new Promise((res) => {
        const img = tex?.image;
        if (!img || (img.complete && img.naturalWidth > 0)) {
          if (tex) tex.needsUpdate = true;
          res();
          return;
        }
        manager.itemStart(label);
        const origLoad = img.onload;
        const origErr = img.onerror;
        img.onload = (ev) => {
          if (typeof origLoad === "function") origLoad.call(img, ev);
          manager.itemEnd(label);
          res();
        };
        img.onerror = (ev) => {
          if (typeof origErr === "function") origErr.call(img, ev);
          manager.itemEnd(label);
          res();
        };
      });
    readyPromise = Promise.all([
      waitTexImg(smaa._areaTexture || smaa.areaTexture, "smaa:area"),
      waitTexImg(smaa._searchTexture || smaa.searchTexture, "smaa:search")
    ]).then(() => {});
  }

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  if (aaMode === "fxaa") {
    const fxaa = new ShaderPass(FXAAShader);
    fxaa.material.uniforms.resolution.value.set(1 / width, 1 / height);
    composer.addPass(fxaa);
    aaPass = fxaa;
  }

  composer.renderPass = renderPass;
  composer.bloomPass = bloomPass;
  composer.aaPass = aaPass;
  composer.outputPass = outputPass;
  composer.renderTarget = renderTarget;
  composer.ready = readyPromise;
  return composer;
}

// ============================================================================
// STAGE 2 3B1B MOTION PRIMITIVES (RIBBONS, ARROWS, BRACES, ANGLES, BACKDROPS)
// ============================================================================

/**
 * Miter-clamped camera-facing antialiased ribbon polyline with arc-length draw-on,
 * per-vertex width tapering, dashed-flow uniforms, and glowing leading tip flare.
 */
export class StrokeRibbon {
  constructor({
    points = [],
    color = 0x38bdf8,
    tipColor = 0xe0f2fe,
    widthPx = 6.0,
    maxPoints = 256,
    opacity = 1.0,
    dashCount = 0.0,
    dashDuty = 0.55,
    dashSpeed = 0.0,
    glowFalloff = 0.62,
    resolution = [1080, 1920]
  } = {}) {
    this.maxPoints = Math.max(2, maxPoints);
    this.pointCount = 0;

    const vertCount = this.maxPoints * 2;
    const idxCount = (this.maxPoints - 1) * 6;
    const positions = new Float32Array(vertCount * 3);
    const prevPositions = new Float32Array(vertCount * 3);
    const nextPositions = new Float32Array(vertCount * 3);
    const sides = new Float32Array(vertCount);
    const progress = new Float32Array(vertCount);
    const widthScales = new Float32Array(vertCount);
    const indices = new Uint16Array(idxCount);

    for (let i = 0; i < this.maxPoints; i++) {
      sides[i * 2] = -1;
      sides[i * 2 + 1] = 1;
      widthScales[i * 2] = 1;
      widthScales[i * 2 + 1] = 1;
    }
    let ptr = 0;
    for (let i = 0; i < this.maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute("aPrevPos", new THREE.BufferAttribute(prevPositions, 3));
    this.geometry.setAttribute("aNextPos", new THREE.BufferAttribute(nextPositions, 3));
    this.geometry.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
    this.geometry.setAttribute("aProgress", new THREE.BufferAttribute(progress, 1));
    this.geometry.setAttribute("aWidthScale", new THREE.BufferAttribute(widthScales, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));

    this.uniforms = {
      uDrawProgress: { value: 1.0 },
      uWidthPx: { value: widthPx },
      uResolution: { value: new THREE.Vector2(resolution[0], resolution[1]) },
      uTipColor: { value: new THREE.Color(tipColor) },
      uBaseOpacity: { value: opacity },
      uDashCount: { value: dashCount },
      uDashDuty: { value: dashDuty },
      uDashSpeed: { value: dashSpeed },
      uTime: { value: 0.0 },
      uGlowFalloff: { value: glowFalloff }
    };

    this.material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec3 aPrevPos;
          attribute vec3 aNextPos;
          attribute float aSide;
          attribute float aProgress;
          attribute float aWidthScale;
          uniform float uWidthPx;
          uniform vec2 uResolution;
          varying float vProgress;
          varying float vSide;`
        )
        .replace(
          "#include <project_vertex>",
          `vProgress = aProgress;
          vSide = aSide;
          vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
          vec4 clipCur = projectionMatrix * mvPosition;
          vec4 clipPrev = projectionMatrix * modelViewMatrix * vec4(aPrevPos, 1.0);
          vec4 clipNext = projectionMatrix * modelViewMatrix * vec4(aNextPos, 1.0);
          vec2 screenScale = uResolution * 0.5;
          vec2 sCur = (clipCur.xy / max(0.0001, abs(clipCur.w))) * screenScale;
          vec2 sPrev = (clipPrev.xy / max(0.0001, abs(clipPrev.w))) * screenScale;
          vec2 sNext = (clipNext.xy / max(0.0001, abs(clipNext.w))) * screenScale;
          vec2 dIn = sCur - sPrev;
          vec2 dOut = sNext - sCur;
          float lIn = length(dIn);
          float lOut = length(dOut);
          vec2 tIn = lIn > 1e-4 ? dIn / lIn : (lOut > 1e-4 ? dOut / lOut : vec2(1.0, 0.0));
          vec2 tOut = lOut > 1e-4 ? dOut / lOut : tIn;
          vec2 nIn = vec2(-tIn.y, tIn.x);
          vec2 nOut = vec2(-tOut.y, tOut.x);
          vec2 miter = nIn + nOut;
          float mLen = length(miter);
          vec2 miterDir = mLen > 1e-4 ? miter / mLen : nIn;
          float miterRatio = 1.0 / max(0.45, dot(miterDir, nIn));
          float clampedMiter = clamp(miterRatio, 0.8, 2.0);
          vec2 offsetPx = miterDir * (uWidthPx * 0.5 * aWidthScale * clampedMiter * aSide);
          clipCur.xy += (offsetPx / screenScale) * abs(clipCur.w);
          gl_Position = clipCur;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uDrawProgress;
          uniform vec3 uTipColor;
          uniform float uBaseOpacity;
          uniform float uDashCount;
          uniform float uDashDuty;
          uniform float uDashSpeed;
          uniform float uTime;
          uniform float uGlowFalloff;
          varying float vProgress;
          varying float vSide;`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          if (uDrawProgress <= 0.001 || vProgress > uDrawProgress) discard;
          if (uDashCount > 0.5) {
            float phase = fract(vProgress * uDashCount - uTime * uDashSpeed);
            float dashMask = smoothstep(0.0, 0.06, phase) * (1.0 - smoothstep(uDashDuty - 0.06, uDashDuty, phase));
            if (dashMask < 0.02) discard;
            diffuseColor.a *= dashMask;
          }
          float tipBand = smoothstep(max(0.0, uDrawProgress - 0.055), uDrawProgress, vProgress) * step(uDrawProgress, 0.995);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTipColor * 1.45, tipBand);
          float dist = abs(vSide);
          float core = 1.0 - smoothstep(uGlowFalloff, 1.0, dist);
          float halo = exp(-dist * dist * 3.5) * 0.35;
          diffuseColor.a *= uBaseOpacity * clamp(core + halo * 0.5, 0.0, 1.0);`
        );
    };

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    if (points.length >= 2) this.setPoints(points);
  }

  setPoints(points, widthProfile = null) {
    const n = Math.min(this.maxPoints, points.length);
    this.pointCount = n;
    if (n < 2) {
      this.geometry.setDrawRange(0, 0);
      return this;
    }

    const posArr = this.geometry.attributes.position.array;
    const prevArr = this.geometry.attributes.aPrevPos.array;
    const nextArr = this.geometry.attributes.aNextPos.array;
    const progArr = this.geometry.attributes.aProgress.array;
    const wArr = this.geometry.attributes.aWidthScale.array;

    const vecs = new Array(n);
    const widths = new Float32Array(n);
    const cum = new Float32Array(n);
    let totalLen = 0;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      vecs[i] = toVec3(p);
      widths[i] = Array.isArray(p) && p.length >= 4 ? Number(p[3]) : 1.0;
      if (i > 0) totalLen += vecs[i].distanceTo(vecs[i - 1]);
      cum[i] = totalLen;
    }
    const denom = totalLen > 1e-6 ? totalLen : 1;

    for (let i = 0; i < n; i++) {
      const cur = vecs[i];
      const prv = vecs[Math.max(0, i - 1)];
      const nxt = vecs[Math.min(n - 1, i + 1)];
      const u = totalLen > 1e-6 ? cum[i] / denom : i / (n - 1);
      const ws =
        typeof widthProfile === "function"
          ? widthProfile(u, i, n)
          : Array.isArray(widthProfile)
            ? widthProfile[i] ?? 1.0
            : widths[i];
      for (let side = 0; side < 2; side++) {
        const v = i * 2 + side;
        const o = v * 3;
        posArr[o] = cur.x;
        posArr[o + 1] = cur.y;
        posArr[o + 2] = cur.z;
        prevArr[o] = prv.x;
        prevArr[o + 1] = prv.y;
        prevArr[o + 2] = prv.z;
        nextArr[o] = nxt.x;
        nextArr[o + 1] = nxt.y;
        nextArr[o + 2] = nxt.z;
        progArr[v] = u;
        wArr[v] = ws;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aPrevPos.needsUpdate = true;
    this.geometry.attributes.aNextPos.needsUpdate = true;
    this.geometry.attributes.aProgress.needsUpdate = true;
    this.geometry.attributes.aWidthScale.needsUpdate = true;
    this.geometry.setDrawRange(0, (n - 1) * 6);
    return this;
  }

  setWidthProfile(fnOrArr) {
    const n = this.pointCount;
    if (n < 2) return this;
    const progArr = this.geometry.attributes.aProgress.array;
    const wArr = this.geometry.attributes.aWidthScale.array;
    for (let i = 0; i < n; i++) {
      const u = progArr[i * 2];
      const ws = typeof fnOrArr === "function" ? fnOrArr(u, i, n) : fnOrArr[i] ?? 1.0;
      wArr[i * 2] = ws;
      wArr[i * 2 + 1] = ws;
    }
    this.geometry.attributes.aWidthScale.needsUpdate = true;
    return this;
  }

  setDash({ count = 0, duty = 0.55, speed = 0 } = {}) {
    this.uniforms.uDashCount.value = count;
    this.uniforms.uDashDuty.value = duty;
    this.uniforms.uDashSpeed.value = speed;
    return this;
  }

  setTime(t) {
    this.uniforms.uTime.value = t;
    return this;
  }

  setProgress(u) {
    this.uniforms.uDrawProgress.value = ManimEase.clamp01(u);
    this.mesh.visible = this.uniforms.uDrawProgress.value > 0.001 && this.pointCount >= 2;
    return this;
  }

  setColor(hex) {
    this.material.color.set(hex);
    return this;
  }
}

export function resamplePolyline(points, sampleCount = 128) {
  const vecs = points.map(toVec3);
  if (vecs.length === 0) return [];
  if (vecs.length === 1) return Array.from({ length: sampleCount }, () => vecs[0].clone());

  const cum = [0];
  let total = 0;
  for (let i = 1; i < vecs.length; i++) {
    total += vecs[i].distanceTo(vecs[i - 1]);
    cum.push(total);
  }
  if (total < 1e-6) return Array.from({ length: sampleCount }, () => vecs[0].clone());

  const out = [];
  let seg = 0;
  for (let i = 0; i < sampleCount; i++) {
    const target = (i / (sampleCount - 1)) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const localU = (target - cum[seg]) / segLen;
    out.push(vecs[seg].clone().lerp(vecs[seg + 1], localU));
  }
  return out;
}

export function morphPolylines(pointsA, pointsB, sampleCount = 128) {
  const ptsA = resamplePolyline(pointsA, sampleCount);
  const ptsB = resamplePolyline(pointsB, sampleCount);
  return {
    ptsA,
    ptsB,
    evalInto(outPts, u, easeFn = ManimEase.smooth) {
      const k = easeFn(ManimEase.clamp01(u));
      for (let i = 0; i < sampleCount; i++) {
        if (!outPts[i]) outPts[i] = new THREE.Vector3();
        outPts[i].lerpVectors(ptsA[i], ptsB[i], k);
      }
      return outPts;
    }
  };
}

function makeTickSprite(text, color = "#94A3B8") {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 64);
  ctx.font = '700 32px Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(String(text), 64, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.7, 0.35, 1);
  return sprite;
}

export class CoordPlane2D {
  constructor({
    xRange = [-4, 4],
    yRange = [-3, 3],
    step = 1,
    plane = "xy",
    axisColor = 0x7dd3fc,
    gridColor = 0x1e293b,
    tickLabels = true
  } = {}) {
    this.group = new THREE.Group();
    this.minorLines = [];
    this.labels = [];
    const mapPt = (x, y) => (plane === "xz" ? [x, 0, y] : [x, y, 0]);

    this.xAxisPos = new StrokeRibbon({ points: [mapPt(0, 0), mapPt(xRange[1], 0)], color: axisColor, widthPx: 4.5, maxPoints: 16 });
    this.xAxisNeg = new StrokeRibbon({ points: [mapPt(0, 0), mapPt(xRange[0], 0)], color: axisColor, widthPx: 4.5, maxPoints: 16 });
    this.yAxisPos = new StrokeRibbon({ points: [mapPt(0, 0), mapPt(0, yRange[1])], color: axisColor, widthPx: 4.5, maxPoints: 16 });
    this.yAxisNeg = new StrokeRibbon({ points: [mapPt(0, 0), mapPt(0, yRange[0])], color: axisColor, widthPx: 4.5, maxPoints: 16 });
    this.group.add(this.xAxisPos.mesh, this.xAxisNeg.mesh, this.yAxisPos.mesh, this.yAxisNeg.mesh);

    const gridPts = [];
    for (let x = Math.ceil(xRange[0] / step) * step; x <= xRange[1] + 1e-4; x += step) {
      if (Math.abs(x) < 1e-4) continue;
      gridPts.push(...mapPt(x, yRange[0]), ...mapPt(x, yRange[1]));
      if (tickLabels && Math.abs(Math.round(x) - x) < 1e-3 && Math.round(x) % 2 === 0) {
        const sp = makeTickSprite(String(Math.round(x)));
        const p = mapPt(x, -0.35);
        sp.position.set(p[0], p[1], p[2]);
        this.labels.push(sp);
        this.group.add(sp);
      }
    }
    for (let y = Math.ceil(yRange[0] / step) * step; y <= yRange[1] + 1e-4; y += step) {
      if (Math.abs(y) < 1e-4) continue;
      gridPts.push(...mapPt(xRange[0], y), ...mapPt(xRange[1], y));
      if (tickLabels && Math.abs(Math.round(y) - y) < 1e-3 && Math.round(y) % 2 === 0) {
        const sp = makeTickSprite(String(Math.round(y)));
        const p = mapPt(-0.42, y);
        sp.position.set(p[0], p[1], p[2]);
        this.labels.push(sp);
        this.group.add(sp);
      }
    }

    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridPts, 3));
    this.gridMat = new THREE.LineBasicMaterial({ color: gridColor, transparent: true, opacity: 0.55 });
    this.gridLines = new THREE.LineSegments(gGeo, this.gridMat);
    this.group.add(this.gridLines);
  }

  setReveal(u) {
    const t = ManimEase.clamp01(u);
    const axisU = ManimEase.smooth(t / 0.55);
    const gridAlpha = ManimEase.smooth((t - 0.35) / 0.65);
    this.xAxisPos.setProgress(axisU);
    this.xAxisNeg.setProgress(axisU);
    this.yAxisPos.setProgress(axisU);
    this.yAxisNeg.setProgress(axisU);
    this.gridMat.opacity = 0.55 * gridAlpha;
    this.gridLines.visible = gridAlpha > 0.01;
    for (const sp of this.labels) {
      sp.material.opacity = gridAlpha;
      sp.visible = gridAlpha > 0.01;
    }
    return this;
  }
}

/**
 * Coherent world-space 3D machined vector arrow (beveled cylindrical shaft + collar + chamfered cone tip).
 */
export class VectorArrow {
  constructor({
    color = 0xf59e0b,
    shaftRadius = 0.042,
    tipRadius = 0.115,
    tipHeight = 0.32,
    emissiveIntensity = 0.42,
    metalness = 0.45,
    roughness = 0.28
  } = {}) {
    this.group = new THREE.Group();
    this.shaftRadius = shaftRadius;
    this.tipRadius = tipRadius;
    this.tipHeight = tipHeight;

    this.material = new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color),
      emissiveIntensity,
      metalness,
      roughness,
      transparent: true,
      opacity: 1.0
    });
    this.collarMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(color),
      emissiveIntensity: emissiveIntensity * 0.5,
      metalness: 0.82,
      roughness: 0.22,
      transparent: true,
      opacity: 1.0
    });

    const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, 1.0, 20);
    shaftGeo.translate(0, 0.5, 0);
    this.shaft = new THREE.Mesh(shaftGeo, this.material);
    this.shaft.castShadow = true;

    const baseCapGeo = new THREE.SphereGeometry(shaftRadius, 16, 12);
    this.baseCap = new THREE.Mesh(baseCapGeo, this.collarMat);

    // Sculpted chamfered arrowhead profile via LatheGeometry
    const tipProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(shaftRadius * 1.15, 0.0),
      new THREE.Vector2(tipRadius * 0.94, tipHeight * 0.08),
      new THREE.Vector2(tipRadius, tipHeight * 0.14),
      new THREE.Vector2(tipRadius * 0.92, tipHeight * 0.22),
      new THREE.Vector2(0.014, tipHeight * 0.96),
      new THREE.Vector2(0.0, tipHeight)
    ];
    const tipGeo = new THREE.LatheGeometry(tipProfile, 24);
    this.tip = new THREE.Mesh(tipGeo, this.material);
    this.tip.castShadow = true;

    const collarGeo = new THREE.TorusGeometry(shaftRadius * 1.25, shaftRadius * 0.26, 10, 24);
    collarGeo.rotateX(Math.PI / 2);
    this.collar = new THREE.Mesh(collarGeo, this.collarMat);

    this.group.add(this.shaft, this.baseCap, this.collar, this.tip);
    this._up = new THREE.Vector3(0, 1, 0);
  }

  setEndpoints(from, to, drawU = 1.0) {
    const a = toVec3(from);
    const b = toVec3(to);
    const u = ManimEase.smooth(drawU);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5 || u <= 0.015) {
      this.group.visible = false;
      return this;
    }
    this.group.visible = true;
    dir.normalize();

    const curLen = len * u;
    const tipScale = ManimEase.easeOutBack(ManimEase.clamp01((u - 0.02) / 0.22));
    const effectiveTipH = Math.min(this.tipHeight * tipScale, curLen * 0.65);
    const shaftLen = Math.max(0.001, curLen - effectiveTipH * 0.9);

    const quat = new THREE.Quaternion().setFromUnitVectors(this._up, dir);

    this.baseCap.position.copy(a);
    this.baseCap.scale.setScalar(Math.min(1, u * 4));

    this.shaft.position.copy(a);
    this.shaft.quaternion.copy(quat);
    this.shaft.scale.set(1, shaftLen, 1);

    const collarPos = a.clone().addScaledVector(dir, shaftLen);
    this.collar.position.copy(collarPos);
    this.collar.quaternion.copy(quat);
    this.collar.scale.setScalar(tipScale);

    this.tip.position.copy(collarPos);
    this.tip.quaternion.copy(quat);
    const tipScalar = effectiveTipH / Math.max(1e-5, this.tipHeight);
    this.tip.scale.setScalar(tipScalar);
    return this;
  }

  setColor(hex) {
    this.material.color.set(hex);
    this.material.emissive.set(hex);
    this.collarMat.emissive.set(hex);
    return this;
  }
}

/** Animated 3B1B angle arc + translucent sector wedge. */
export class AngleArc {
  constructor({
    radius = 0.9,
    color = 0x7dd3fc,
    widthPx = 4.5,
    fillOpacity = 0.16,
    segments = 48
  } = {}) {
    this.radius = radius;
    this.segments = segments;
    this.group = new THREE.Group();
    this.ribbon = new StrokeRibbon({ color, widthPx, maxPoints: segments + 2 });
    this.fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: fillOpacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.fillGeo = new THREE.BufferGeometry();
    this.fillGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((segments + 2) * 3), 3));
    const idx = [];
    for (let i = 1; i <= segments; i++) idx.push(0, i, i + 1);
    this.fillGeo.setIndex(idx);
    this.fillMesh = new THREE.Mesh(this.fillGeo, this.fillMat);
    this.group.add(this.fillMesh, this.ribbon.mesh);
  }

  setAngle({ center = [0, 0, 0], normal = [0, 0, 1], startDir = [1, 0, 0], angle = Math.PI * 0.5, progress = 1.0 } = {}) {
    const u = ManimEase.smooth(progress);
    if (u <= 0.01 || Math.abs(angle) < 1e-4) {
      this.group.visible = false;
      return this;
    }
    this.group.visible = true;
    const c = toVec3(center);
    const n = toVec3(normal).normalize();
    const uAxis = toVec3(startDir).normalize();
    const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();

    const curAngle = angle * u;
    const pts = [];
    const pos = this.fillGeo.attributes.position.array;
    pos[0] = c.x;
    pos[1] = c.y;
    pos[2] = c.z;
    for (let i = 0; i <= this.segments; i++) {
      const th = (i / this.segments) * curAngle;
      const p = c
        .clone()
        .addScaledVector(uAxis, Math.cos(th) * this.radius)
        .addScaledVector(vAxis, Math.sin(th) * this.radius);
      pts.push(p);
      const o = (i + 1) * 3;
      pos[o] = p.x;
      pos[o + 1] = p.y;
      pos[o + 2] = p.z;
    }
    this.fillGeo.attributes.position.needsUpdate = true;
    this.ribbon.setPoints(pts).setProgress(1.0);
    return this;
  }
}

/** Animated Manim-style caliper/dimension brace between two 3D points. */
export class DimensionBrace {
  constructor({ color = 0x38bdf8, widthPx = 4.0, height = 0.22 } = {}) {
    this.height = height;
    this.group = new THREE.Group();
    this.ribbon = new StrokeRibbon({ color, widthPx, maxPoints: 32 });
    this.group.add(this.ribbon.mesh);
  }

  setEndpoints(from, to, normal = [0, 1, 0], progress = 1.0) {
    const a = toVec3(from);
    const b = toVec3(to);
    const n = toVec3(normal).normalize();
    const u = ManimEase.smooth(progress);
    if (u <= 0.01) {
      this.group.visible = false;
      return this;
    }
    this.group.visible = true;
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.normalize();
    const h = this.height;
    const mid = a.clone().lerp(b, 0.5);
    const pts = [
      a,
      a.clone().addScaledVector(n, h * 0.55),
      mid.clone().addScaledVector(dir, -len * 0.06).addScaledVector(n, h * 0.55),
      mid.clone().addScaledVector(n, h),
      mid.clone().addScaledVector(dir, len * 0.06).addScaledVector(n, h * 0.55),
      b.clone().addScaledVector(n, h * 0.55),
      b
    ];
    this.ribbon.setPoints(pts).setProgress(u);
    return this;
  }
}

/** Smooth filled area ribbon / integral sweep between two 3D curves. */
export class AreaRibbon {
  constructor({ color = 0x38bdf8, opacity = 0.24, maxSamples = 96 } = {}) {
    this.maxSamples = maxSamples;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(maxSamples * 2 * 3), 3));
    const indices = [];
    for (let i = 0; i < maxSamples - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.geo.setIndex(indices);
    this.mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  setCurves(curveA, curveB, progress = 1.0) {
    const u = ManimEase.clamp01(progress);
    const n = this.maxSamples;
    const aPts = resamplePolyline(curveA, n);
    const bPts = resamplePolyline(curveB, n);
    if (aPts.length < 2 || bPts.length < 2 || u <= 0.01) {
      this.mesh.visible = false;
      return this;
    }
    this.mesh.visible = true;
    const pos = this.geo.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      pos[o] = aPts[i].x;
      pos[o + 1] = aPts[i].y;
      pos[o + 2] = aPts[i].z;
      pos[o + 3] = bPts[i].x;
      pos[o + 4] = bPts[i].y;
      pos[o + 5] = bPts[i].z;
    }
    this.geo.attributes.position.needsUpdate = true;
    const activeSegs = Math.max(1, Math.floor((n - 1) * u));
    this.geo.setDrawRange(0, activeSegs * 6);
    return this;
  }
}

// ============================================================================
// BACKDROP PRESETS (BOKEH DOT LATTICE, LINEAR-SAFE DARK UNIFORMS, FOG/HALO)
// ============================================================================

export function createStudioBackdrop(preset = "infinite_grid", palette = {}) {
  if (preset === "outdoor_sky" || preset === "outdoor_golden_hour" || preset === "outdoor_overcast") {
    const mode = preset === "outdoor_golden_hour" ? "golden_hour" : preset === "outdoor_overcast" ? "overcast" : "daylight";
    const cfg = { ...OUTDOOR_LIGHTING_PRESETS[mode], ...palette };
    const elev = THREE.MathUtils.degToRad(cfg.sunElevationDeg);
    const azim = THREE.MathUtils.degToRad(cfg.sunAzimuthDeg);
    const sunDir = new THREE.Vector3(
      Math.cos(elev) * Math.sin(azim),
      Math.sin(elev),
      Math.cos(elev) * Math.cos(azim)
    ).normalize();
    const skyMat = createOutdoorSkyDomeMaterial(cfg, sunDir);
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), skyMat);
    skyDome.frustumCulled = false;
    const group = new THREE.Group();
    group.add(skyDome);
    if (palette.scene && palette.scene.isScene && !palette.scene.fog) {
      palette.scene.fog = new THREE.FogExp2(cfg.fogColor, palette.fogDensity ?? cfg.fogDensity);
    }
    return {
      group,
      applyFog(scene, density = cfg.fogDensity) {
        if (scene) scene.fog = new THREE.FogExp2(cfg.fogColor, density);
      },
      update(t) {
        skyMat.uniforms.uTime.value = t;
      }
    };
  }

  const group = new THREE.Group();
  const accent = new THREE.Color(palette.accent || "#38BDF8");
  const secondary = new THREE.Color(palette.secondary || "#1E293B");
  const bgColor = new THREE.Color(palette.background || "#070A12");
  const haloColor = new THREE.Color(palette.halo || "#101B36");
  const uTime = { value: 0 };

  if (palette.scene && palette.scene.isScene) {
    palette.scene.background = bgColor.clone();
    if (!palette.scene.fog) {
      palette.scene.fog = new THREE.FogExp2(bgColor.getHex(), palette.fogDensity ?? 0.024);
    }
  }

  // Subtle volumetric radial studio halo behind centerY
  const haloGeo = new THREE.PlaneGeometry(34, 34);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false
  });
  haloMat.onBeforeCompile = (shader) => {
    shader.uniforms.uBg = { value: bgColor };
    shader.uniforms.uHalo = { value: haloColor };
    shader.uniforms.uAccent = { value: accent };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vHaloUv;")
      .replace("#include <project_vertex>", "vHaloUv = uv;\n#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uBg;\nuniform vec3 uHalo;\nuniform vec3 uAccent;\nvarying vec2 vHaloUv;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float d = length(vHaloUv - vec2(0.5, 0.56));
        float glow = exp(-d * d * 7.5);
        diffuseColor.rgb = mix(uBg, mix(uHalo, uAccent, 0.16), glow);
        diffuseColor.a = 0.55 * glow;`
      );
  };
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(0, 0.2, -13);
  group.add(haloMesh);

  if (preset === "dot_lattice") {
    const count = 340;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const rng = mulberry32(4207);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 22;
      positions[i * 3 + 1] = (rng() - 0.5) * 18;
      positions[i * 3 + 2] = -3.5 - rng() * 14;
      sizes[i] = 10.0 + rng() * 24.0;
      phases[i] = rng() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uAccent: { value: accent },
        uSecondary: { value: new THREE.Color("#7DD3FC") },
        uTime
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        varying float vAlpha;
        varying float vMix;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float depthFade = clamp(1.0 - (-mvPosition.z - 3.0) / 18.0, 0.12, 1.0);
          float twinkle = 0.72 + 0.28 * sin(uTime * 1.1 + aPhase);
          vAlpha = depthFade * twinkle * 0.45;
          vMix = fract(aPhase * 0.3183);
          gl_PointSize = aSize * (10.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uAccent;
        uniform vec3 uSecondary;
        varying float vAlpha;
        varying float vMix;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          float soft = pow(1.0 - d, 2.2);
          float core = smoothstep(0.45, 0.0, d);
          vec3 col = mix(uAccent, uSecondary, vMix);
          gl_FragColor = vec4(col, vAlpha * (soft * 0.75 + core * 0.35));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const pts = new THREE.Points(geo, mat);
    group.add(pts);
    return {
      group,
      applyFog(scene, density = 0.024) {
        if (scene) scene.fog = new THREE.FogExp2(bgColor.getHex(), density);
      },
      update(t) {
        uTime.value = t;
        pts.rotation.y = Math.sin(t * 0.1) * 0.05;
      }
    };
  }

  if (preset === "horizon_band") {
    const geo = new THREE.PlaneGeometry(40, 28);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uAccent = { value: accent };
      shader.uniforms.uBg = { value: bgColor };
      shader.uniforms.uHalo = { value: haloColor };
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vUvBg;")
        .replace("#include <project_vertex>", "vUvBg = uv;\n#include <project_vertex>");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uAccent;\nuniform vec3 uBg;\nuniform vec3 uHalo;\nuniform float uTime;\nvarying vec2 vUvBg;"
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float band = exp(-pow((vUvBg.y - 0.48) * 4.5, 2.0));
          float sweep = 0.5 + 0.5 * sin(vUvBg.x * 6.283 + uTime * 0.4);
          vec3 horizonCol = mix(uHalo, uAccent * 0.35, 0.35 + 0.25 * sweep);
          diffuseColor.rgb = mix(uBg, horizonCol, band * 0.75);`
        );
    };
    const plane = new THREE.Mesh(geo, mat);
    plane.position.set(0, 0, -11);
    group.add(plane);
    return {
      group,
      applyFog(scene, density = 0.024) {
        if (scene) scene.fog = new THREE.FogExp2(bgColor.getHex(), density);
      },
      update(t) {
        uTime.value = t;
      }
    };
  }

  if (preset === "void_vignette") {
    const geo = new THREE.PlaneGeometry(40, 40);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, depthWrite: false });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uAccent = { value: accent };
      shader.uniforms.uBg = { value: bgColor };
      shader.uniforms.uHalo = { value: haloColor };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vUvBg;")
        .replace("#include <project_vertex>", "vUvBg = uv;\n#include <project_vertex>");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uAccent;\nuniform vec3 uBg;\nuniform vec3 uHalo;\nvarying vec2 vUvBg;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float d = length(vUvBg - vec2(0.5));
          vec3 centerTint = mix(uHalo, uAccent * 0.22, 0.22);
          diffuseColor.rgb = mix(centerTint, uBg, smoothstep(0.06, 0.72, d));`
        );
    };
    const plane = new THREE.Mesh(geo, mat);
    plane.position.set(0, 0, -11.5);
    group.add(plane);
    return {
      group,
      applyFog(scene, density = 0.024) {
        if (scene) scene.fog = new THREE.FogExp2(bgColor.getHex(), density);
      },
      update() {}
    };
  }

  // Default: "infinite_grid" or "polar_radar" using GLSL fwidth AA on MeshBasicMaterial
  const isPolar = preset === "polar_radar";
  const geo = new THREE.PlaneGeometry(48, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccent = { value: accent };
    shader.uniforms.uGrid = { value: secondary };
    shader.uniforms.uIsPolar = { value: isPolar ? 1.0 : 0.0 };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPos;")
      .replace(
        "#include <project_vertex>",
        "vec4 wp = modelMatrix * vec4(transformed, 1.0);\nvWorldPos = wp.xyz;\n#include <project_vertex>"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uAccent;\nuniform vec3 uGrid;\nuniform float uIsPolar;\nvarying vec3 vWorldPos;"
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float dist = length(vWorldPos.xz);
        float fade = exp(-dist * 0.095);
        float lineAlpha = 0.0;
        vec3 col = uGrid;
        if (uIsPolar > 0.5) {
          float r = dist * 0.85;
          float dr = abs(fract(r - 0.5) - 0.5) / max(1e-4, fwidth(r));
          float ring = 1.0 - min(dr, 1.0);
          float ang = atan(vWorldPos.z, vWorldPos.x) * (6.0 / 3.14159265);
          float da = abs(fract(ang - 0.5) - 0.5) / max(1e-4, fwidth(ang));
          float spoke = (1.0 - min(da, 1.0)) * 0.45;
          lineAlpha = max(ring, spoke) * 0.42;
          col = mix(uGrid, uAccent, ring * 0.55);
        } else {
          vec2 coord = vWorldPos.xz;
          vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(vec2(1e-4), fwidth(coord));
          float minor = 1.0 - min(min(grid.x, grid.y), 1.0);
          vec2 majorCoord = vWorldPos.xz * 0.25;
          vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / max(vec2(1e-4), fwidth(majorCoord));
          float major = 1.0 - min(min(majorGrid.x, majorGrid.y), 1.0);
          lineAlpha = max(minor * 0.22, major * 0.42);
          col = mix(uGrid, uAccent, major * 0.45);
        }
        diffuseColor.rgb = col;
        diffuseColor.a = lineAlpha * fade;`
      );
  };
  const gridMesh = new THREE.Mesh(geo, mat);
  gridMesh.position.y = options.gridY ?? -2.2;
  group.add(gridMesh);
  return {
    group,
    applyFog(scene, density = 0.024) {
      if (scene) scene.fog = new THREE.FogExp2(bgColor.getHex(), density);
    },
    update(t) {
      uTime.value = t;
    }
  };
}

// ============================================================================
// CINEMATIC SPLINE CAMERA RIG
// ============================================================================

function catmullRomPoint(p0, p1, p2, p3, u, out) {
  const u2 = u * u;
  const u3 = u2 * u;
  out.x = 0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
  out.y = 0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);
  out.z = 0.5 * (2 * p1.z + (-p0.z + p2.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3);
  return out;
}

export function createBeatCameraRig(
  beats,
  camera,
  { defaultArchetype = "hero_with_deck", transitionSec = 0.9, breathAmplitude = 0.03 } = {}
) {
  const _pos = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _viewDir = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  const safeBeats = Array.isArray(beats) ? beats : [];
  const positions = safeBeats.map((b) => toVec3(b.camera?.position || [0, 2.2, 10]));
  const targets = safeBeats.map((b) => toVec3(b.camera?.target || [0, 0, 0]));

  function getBeatCenterY(beat) {
    const archName = beat?.layout_archetype || defaultArchetype;
    return LAYOUT_ARCHETYPES[archName]?.centerY ?? 608;
  }

  function applyBeatMotion(pos, target, beat, localU, t) {
    const motion = String(beat?.camera?.motion || "").toLowerCase();
    const sU = ManimEase.smooth(localU);
    _viewDir.copy(target).sub(pos);
    const dist = Math.max(0.2, _viewDir.length());
    _viewDir.normalize();
    _right.crossVectors(_viewDir, _up).normalize();

    if (motion.includes("push") || motion.includes("zoom")) {
      pos.addScaledVector(_viewDir, Math.min(1.1, dist * 0.14) * sU);
    }
    if (motion.includes("pull") || motion.includes("reveal")) {
      pos.addScaledVector(_viewDir, -Math.min(1.2, dist * 0.16) * sU);
    }
    if (motion.includes("orbit")) {
      const angle = (sU - 0.5) * 0.34;
      const offset = pos.clone().sub(target);
      offset.applyAxisAngle(_up, angle);
      pos.copy(target).add(offset);
    }
    if (motion.includes("arc")) {
      const angle = (sU - 0.5) * 0.26;
      const offset = pos.clone().sub(target);
      offset.applyAxisAngle(_up, angle);
      offset.y += Math.sin(sU * Math.PI) * 0.35;
      pos.copy(target).add(offset);
    }
    if (motion.includes("dolly") || motion.includes("track")) {
      pos.addScaledVector(_right, (sU - 0.5) * 0.9);
      target.addScaledVector(_right, (sU - 0.5) * 0.35);
    }
    if (motion.includes("crane")) {
      pos.y += (sU - 0.5) * 0.95;
      target.y += (sU - 0.5) * 0.2;
    }
    if (motion.includes("drift")) {
      pos.addScaledVector(_right, Math.sin(sU * Math.PI) * 0.42);
      pos.y += Math.cos(sU * Math.PI * 0.5) * 0.18;
    }
    if (motion.includes("impact") || motion.includes("shake")) {
      const localSec = t - Number(beat.start_sec ?? 0);
      const decay = Math.exp(-localSec * 4.5);
      const sx = Math.sin(t * 43.0) * 0.08 * decay;
      const sy = Math.cos(t * 57.0) * 0.06 * decay;
      pos.addScaledVector(_right, sx);
      pos.y += sy;
    }

    if (breathAmplitude > 0) {
      pos.x += Math.sin(t * 0.72) * breathAmplitude;
      pos.y += Math.cos(t * 0.55) * breathAmplitude * 0.7;
    }
  }

  return {
    update(t) {
      if (safeBeats.length === 0) return;
      let idx = safeBeats.findIndex((b) => t >= b.start_sec && t < b.end_sec);
      if (idx === -1) idx = safeBeats.length - 1;
      const cur = safeBeats[idx];
      const prev = idx > 0 ? safeBeats[idx - 1] : cur;

      const curDur = Math.max(1e-3, cur.end_sec - cur.start_sec);
      const localU = ManimEase.clamp01((t - cur.start_sec) / curDur);
      const blendWindow = Math.min(transitionSec, curDur * 0.48);
      const blendU = idx > 0 ? ManimEase.smooth((t - cur.start_sec) / Math.max(1e-3, blendWindow)) : 1.0;

      const i0 = Math.max(0, idx - 2);
      const i1 = Math.max(0, idx - 1);
      const i2 = idx;
      const i3 = Math.min(safeBeats.length - 1, idx + 1);

      if (idx > 0 && blendU < 0.999) {
        catmullRomPoint(positions[i0], positions[i1], positions[i2], positions[i3], blendU, _pos);
        catmullRomPoint(targets[i0], targets[i1], targets[i2], targets[i3], blendU, _target);
      } else {
        _pos.copy(positions[idx]);
        _target.copy(targets[idx]);
      }

      applyBeatMotion(_pos, _target, cur, localU, t);

      const fovPrev = Number(prev.camera?.fov ?? 40);
      const fovCur = Number(cur.camera?.fov ?? 40);
      const fov = fovPrev + (fovCur - fovPrev) * blendU;

      const cyPrev = getBeatCenterY(prev);
      const cyCur = getBeatCenterY(cur);
      const centerY = Math.round(cyPrev + (cyCur - cyPrev) * blendU);

      camera.position.copy(_pos);
      camera.lookAt(_target);
      camera.fov = fov;
      if (Math.abs(centerY - 960) <= 1) {
        camera.clearViewOffset();
      } else {
        camera.setViewOffset(1080, 1920, 0, -(centerY - 960), 1080, 1920);
      }
      camera.updateProjectionMatrix();
    }
  };
}

// ============================================================================
// PURE SVG 2D OVERLAYS (ZERO <foreignObject> DETACHMENT, SAFE-ZONE CLAMPING)
// ============================================================================

export class Overlay2D {
  constructor(containerEl = document.body) {
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svg.setAttribute("viewBox", "0 0 1080 1920");
    this.svg.style.cssText =
      "position:fixed;inset:0;width:1080px;height:1920px;pointer-events:none;z-index:10;overflow:visible;";
    containerEl.appendChild(this.svg);

    const mc = document.createElement("canvas");
    this._measureCtx = mc.getContext("2d");
    this._spotCounter = 0;
  }

  beginFrame() {
    this.svg.innerHTML = "";
    this._spotCounter = 0;
  }

  project(worldVec3, camera) {
    const v = toVec3(worldVec3).project(camera);
    if (v.z <= -1 || v.z >= 1) return null;
    const x = (v.x * 0.5 + 0.5) * 1080;
    const y = (-v.y * 0.5 + 0.5) * 1920;
    if (x < 24 || x > 1056 || y < 32 || y > 1360) return null;
    return { x, y, ndcZ: v.z };
  }

  _measureText(text, font) {
    if (!this._measureCtx) return String(text).length * 11;
    this._measureCtx.font = font;
    return this._measureCtx.measureText(String(text)).width;
  }

  /**
   * Pure SVG leader callout anchored tightly to the elbow endpoint on both left and right sides,
   * with safe-zone clamping away from top_zone, lower_deck, and captions.
   */
  leaderCallout({
    worldPos,
    camera,
    anchorX,
    anchorY,
    label,
    value = "",
    tone = "cyan",
    progress = 1.0,
    minY = 236,
    maxY = 1320
  }) {
    const p = this.project(worldPos, camera);
    const u = ManimEase.smooth(progress);
    if (!p || u <= 0.02) return;

    const color =
      tone === "red" ? "#FF4D5A" : tone === "mint" ? "#34D399" : tone === "amber" ? "#F59E0B" : "#38BDF8";

    const font = '700 18px Menlo, Monaco, Consolas, "Liberation Mono", monospace';
    const labelStr = String(label || "");
    const valueStr = String(value || "");
    const labelW = this._measureText(labelStr, font);
    const valueW = valueStr ? this._measureText(valueStr, font) : 0;
    const gapW = valueStr ? 10 : 0;
    const padX = 14;
    const pillH = 38;
    const pillW = Math.ceil(padX * 2 + labelW + gapW + valueW);

    const safeAY = Math.max(minY + pillH * 0.5, Math.min(maxY - pillH * 0.5, anchorY));
    const rightSide = anchorX >= p.x;
    let safeAX = anchorX;
    if (rightSide) {
      safeAX = Math.max(36, Math.min(1044 - pillW, anchorX));
    } else {
      safeAX = Math.max(36 + pillW, Math.min(1044, anchorX));
    }

    const elbowX = p.x + (safeAX - p.x) * 0.42;
    const d = `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${elbowX.toFixed(1)} ${safeAY.toFixed(1)} L ${safeAX.toFixed(1)} ${safeAY.toFixed(1)}`;
    const pathLen = Math.hypot(elbowX - p.x, safeAY - p.y) + Math.abs(safeAX - elbowX);

    const ns = "http://www.w3.org/2000/svg";
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", "2.5");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("stroke-dasharray", pathLen.toFixed(1));
    path.setAttribute("stroke-dashoffset", (pathLen * (1 - u)).toFixed(1));
    this.svg.appendChild(path);

    const ring = document.createElementNS(ns, "circle");
    ring.setAttribute("cx", p.x.toFixed(1));
    ring.setAttribute("cy", p.y.toFixed(1));
    ring.setAttribute("r", (9 * u).toFixed(1));
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", color);
    ring.setAttribute("stroke-opacity", "0.45");
    ring.setAttribute("stroke-width", "1.5");
    this.svg.appendChild(ring);

    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", p.x.toFixed(1));
    dot.setAttribute("cy", p.y.toFixed(1));
    dot.setAttribute("r", (4.5 * u).toFixed(1));
    dot.setAttribute("fill", color);
    this.svg.appendChild(dot);

    if (u > 0.3) {
      const cardOpacity = ManimEase.clamp01((u - 0.3) / 0.45);
      const pillX = rightSide ? safeAX : safeAX - pillW;
      const pillY = safeAY - pillH * 0.5;

      const g = document.createElementNS(ns, "g");
      g.setAttribute("opacity", cardOpacity.toFixed(2));

      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", pillX.toFixed(1));
      rect.setAttribute("y", pillY.toFixed(1));
      rect.setAttribute("width", String(pillW));
      rect.setAttribute("height", String(pillH));
      rect.setAttribute("rx", "10");
      rect.setAttribute("fill", "rgba(9, 13, 24, 0.90)");
      rect.setAttribute("stroke", color);
      rect.setAttribute("stroke-width", "1.5");
      g.appendChild(rect);

      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", (pillX + padX).toFixed(1));
      txt.setAttribute("y", (safeAY + 6).toFixed(1));
      txt.setAttribute("fill", "#F8FAFC");
      txt.setAttribute("font-family", 'Menlo, Monaco, Consolas, "Liberation Mono", monospace');
      txt.setAttribute("font-size", "18");
      txt.setAttribute("font-weight", "700");
      txt.textContent = labelStr;
      g.appendChild(txt);

      if (valueStr) {
        const valTxt = document.createElementNS(ns, "text");
        valTxt.setAttribute("x", (pillX + padX + labelW + gapW).toFixed(1));
        valTxt.setAttribute("y", (safeAY + 6).toFixed(1));
        valTxt.setAttribute("fill", color);
        valTxt.setAttribute("font-family", 'Menlo, Monaco, Consolas, "Liberation Mono", monospace');
        valTxt.setAttribute("font-size", "18");
        valTxt.setAttribute("font-weight", "700");
        valTxt.textContent = valueStr;
        g.appendChild(valTxt);
      }

      this.svg.appendChild(g);
    }
  }

  /** Soft radialGradient vignette spotlight + animated dashed reticle ring. */
  spotlight({
    screenX,
    screenY,
    radiusX = 160,
    radiusY = 110,
    progress = 1.0,
    dimOpacity = 0.45,
    tone = "cyan",
    time = 0
  }) {
    const u = ManimEase.smooth(progress);
    if (u <= 0.01) return;
    const color = tone === "red" ? "#FF4D5A" : tone === "mint" ? "#34D399" : tone === "amber" ? "#F59E0B" : "#38BDF8";
    const ns = "http://www.w3.org/2000/svg";
    const uid = `spot_${++this._spotCounter}`;

    const defs = document.createElementNS(ns, "defs");
    defs.innerHTML = `
      <radialGradient id="${uid}_grad" cx="0.5" cy="0.5" r="0.5" gradientUnits="objectBoundingBox">
        <stop offset="0%" stop-color="black" stop-opacity="1"/>
        <stop offset="52%" stop-color="black" stop-opacity="0.78"/>
        <stop offset="100%" stop-color="black" stop-opacity="0"/>
      </radialGradient>
      <mask id="${uid}_mask">
        <rect width="1080" height="1920" fill="white"/>
        <ellipse cx="${screenX}" cy="${screenY}" rx="${(radiusX * 1.55).toFixed(1)}" ry="${(radiusY * 1.55).toFixed(1)}" fill="url(#${uid}_grad)"/>
      </mask>`;
    this.svg.appendChild(defs);

    const dimRect = document.createElementNS(ns, "rect");
    dimRect.setAttribute("width", "1080");
    dimRect.setAttribute("height", "1920");
    dimRect.setAttribute("fill", `rgba(4,6,12,${(dimOpacity * u).toFixed(3)})`);
    dimRect.setAttribute("mask", `url(#${uid}_mask)`);
    this.svg.appendChild(dimRect);

    // Outer rotating dashed reticle ring
    const outerRing = document.createElementNS(ns, "ellipse");
    outerRing.setAttribute("cx", String(screenX));
    outerRing.setAttribute("cy", String(screenY));
    outerRing.setAttribute("rx", (radiusX * 1.1).toFixed(1));
    outerRing.setAttribute("ry", (radiusY * 1.1).toFixed(1));
    outerRing.setAttribute("fill", "none");
    outerRing.setAttribute("stroke", color);
    outerRing.setAttribute("stroke-opacity", (0.52 * u).toFixed(2));
    outerRing.setAttribute("stroke-width", "1.5");
    outerRing.setAttribute("stroke-dasharray", "10 8");
    outerRing.setAttribute("stroke-dashoffset", (-time * 28).toFixed(1));
    this.svg.appendChild(outerRing);

    // Inner precision draw-on ring
    const ring = document.createElementNS(ns, "ellipse");
    const perim = Math.PI * (3 * (radiusX + radiusY) - Math.sqrt((3 * radiusX + radiusY) * (radiusX + 3 * radiusY)));
    ring.setAttribute("cx", String(screenX));
    ring.setAttribute("cy", String(screenY));
    ring.setAttribute("rx", String(radiusX));
    ring.setAttribute("ry", String(radiusY));
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", color);
    ring.setAttribute("stroke-width", "2.75");
    ring.setAttribute("stroke-dasharray", perim.toFixed(1));
    ring.setAttribute("stroke-dashoffset", (perim * (1 - u)).toFixed(1));
    this.svg.appendChild(ring);
  }
}

// ============================================================================
// REAL-WORLD HUMAN SCALE & ARTICULATED PEOPLE FIGURES
// ============================================================================

/**
 * Create a realistic-proportioned articulated human figure grounded at y = 0.
 * Use in real-world scenes for human scale, everyday context, and motion.
 * Supports poses: "standing" | "walking" | "pointing" | "observing" | "working"
 * and deterministic `setPose(pose, phase)` animation inside `renderAtTime(t)`.
 */
export function createHumanFigure(options = {}) {
  const height = options.height ?? 1.75;
  const s = height / 1.75;
  const root = new THREE.Group();
  root.scale.setScalar(s);

  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinTone ?? 0xd8a17d,
    roughness: 0.62,
    metalness: 0.02
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.clothingColor ?? 0x2563eb,
    roughness: 0.82,
    metalness: 0.04
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsColor ?? 0x1e293b,
    roughness: 0.85,
    metalness: 0.04
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.hairColor ?? 0x29211d,
    roughness: 0.78,
    metalness: 0.05
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: options.shoeColor ?? 0x18181b,
    roughness: 0.55,
    metalness: 0.1
  });

  const body = new THREE.Group();
  root.add(body);

  // Pelvis / hips at y = 0.88
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.08, 6, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.85, 1.0, 0.78);
  pelvis.position.set(0, 0.9, 0);
  body.add(pelvis);

  // Torso (tapered chest + waist)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.94, 0);
  body.add(torsoPivot);

  const torsoGeo = new THREE.CylinderGeometry(0.155, 0.118, 0.44, 14);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.scale.set(1.05, 1.0, 0.68);
  torso.position.set(0, 0.23, 0);
  torsoPivot.add(torso);

  if (options.safetyVest) {
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.65,
      metalness: 0.05
    });
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.124, 0.36, 14), vestMat);
    vest.scale.set(1.06, 1.0, 0.71);
    vest.position.set(0, 0.22, 0);
    torsoPivot.add(vest);
  }

  // Neck + Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.47, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.09, 10), skinMat);
  neck.position.set(0, 0.04, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.17, 0.01);
  headPivot.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.109, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 0.18, 0.0);
  hair.rotation.x = -0.18;
  headPivot.add(hair);

  if (options.hat === "hardhat") {
    const hatMat = new THREE.MeshPhysicalMaterial({
      color: options.hatColor ?? 0xf59e0b,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.6
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.122, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat
    );
    dome.position.set(0, 0.195, 0.01);
    headPivot.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.148, 0.016, 16), hatMat);
    brim.position.set(0, 0.195, 0.025);
    headPivot.add(brim);
  } else if (options.hat === "cap") {
    const capMat = new THREE.MeshStandardMaterial({
      color: options.hatColor ?? 0x1d4ed8,
      roughness: 0.78
    });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    crown.position.set(0, 0.19, 0.005);
    headPivot.add(crown);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 12, 1, false, -0.9, 1.8), capMat);
    visor.position.set(0, 0.185, 0.08);
    headPivot.add(visor);
  }

  // Arms
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.19, 0.42, 0);
    torsoPivot.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.22, 6, 10), shirtMat);
    upper.position.set(0, -0.12, 0);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.21, 6, 10), skinMat);
    lower.position.set(0, -0.12, 0);
    elbow.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    hand.position.set(0, -0.25, 0);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  // Legs (grounded so sole sits at y = 0)
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, 0.88, 0);
    body.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.32, 6, 12), pantsMat);
    thigh.position.set(0, -0.2, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.34, 6, 12), pantsMat);
    shin.position.set(0, -0.2, 0);
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.41, 0.045);
    knee.add(shoe);

    return { hip, knee };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const setPose = (pose = "standing", phase = 0) => {
    body.position.y = 0;
    torsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0, 0, 0.08);
    leftArm.elbow.rotation.set(-0.12, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, -0.08);
    rightArm.elbow.rotation.set(-0.12, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);

    if (pose === "walking") {
      const a = phase * Math.PI * 2;
      const swing = Math.sin(a) * 0.48;
      body.position.y = Math.abs(Math.cos(a)) * 0.025;
      torsoPivot.rotation.x = 0.06;
      torsoPivot.rotation.y = Math.sin(a) * 0.08;
      leftLeg.hip.rotation.x = swing;
      rightLeg.hip.rotation.x = -swing;
      leftLeg.knee.rotation.x = Math.max(0, -Math.cos(a) * 0.55);
      rightLeg.knee.rotation.x = Math.max(0, Math.cos(a) * 0.55);
      leftArm.shoulder.rotation.x = -swing * 0.8;
      rightArm.shoulder.rotation.x = swing * 0.8;
      leftArm.elbow.rotation.x = -0.35;
      rightArm.elbow.rotation.x = -0.35;
    } else if (pose === "pointing") {
      torsoPivot.rotation.y = -0.15;
      rightArm.shoulder.rotation.set(-1.15, 0, -0.18);
      rightArm.elbow.rotation.set(-0.15, 0, 0);
      headPivot.rotation.y = -0.12;
    } else if (pose === "observing") {
      headPivot.rotation.x = -0.18;
      headPivot.rotation.y = Math.sin(phase * Math.PI * 2) * 0.14;
      rightArm.shoulder.rotation.set(-0.65, 0, -0.12);
      rightArm.elbow.rotation.set(-1.25, 0, 0);
    } else if (pose === "working") {
      torsoPivot.rotation.x = 0.22;
      leftArm.shoulder.rotation.set(-0.75, 0.2, 0.1);
      leftArm.elbow.rotation.set(-0.65, 0, 0);
      rightArm.shoulder.rotation.set(-0.85, -0.2, -0.1);
      rightArm.elbow.rotation.set(-0.75, 0, 0);
    } else {
      // subtle natural idle breathing
      const b = Math.sin(phase * Math.PI * 2);
      torsoPivot.rotation.x = b * 0.015;
      headPivot.rotation.y = b * 0.04;
    }
  };

  setPose(options.pose || "standing", options.walkPhase ?? 0);

  return {
    group: root,
    limbs: { body, torso: torsoPivot, head: headPivot, leftArm, rightArm, leftLeg, rightLeg },
    setPose
  };
}
