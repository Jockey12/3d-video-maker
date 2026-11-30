// Single-source Stage 3 Motion Graphics & Kinetic Typography renderer
// Shared by scripts/render_stage3.mjs and resources/remotion/src/WaitWhyOverlay.tsx

export const STAGE3_LAYOUTS = {
  hero_with_deck: {
    top_zone: { x: 64, y: 48, width: 952, height: 192 },
    lower_deck: { x: 64, y: 976, width: 952, height: 360 }
  },
  split_compare: {
    top_zone: { x: 64, y: 48, width: 952, height: 172 },
    upper_stage: { x: 64, y: 236, width: 952, height: 536 },
    lower_stage: { x: 64, y: 796, width: 952, height: 540 }
  },
  equation_focus: {
    top_zone: { x: 64, y: 64, width: 952, height: 476 }
  },
  full_bleed_3d: {
    top_zone: { x: 64, y: 48, width: 952, height: 152 }
  },
  bento_grid: {
    top_zone: { x: 64, y: 48, width: 952, height: 172 },
    mid_left: { x: 64, y: 236, width: 460, height: 524 },
    mid_right: { x: 556, y: 236, width: 460, height: 524 },
    lower_deck: { x: 64, y: 784, width: 952, height: 552 }
  }
};

export const TONE_COLORS = {
  cyan: { main: "#38BDF8", soft: "rgba(56, 189, 248, 0.18)", text: "#7DD3FC", rgb: "56, 189, 248" },
  red: { main: "#FF4D5A", soft: "rgba(255, 77, 90, 0.18)", text: "#FDA4AF", rgb: "255, 77, 90" },
  mint: { main: "#34D399", soft: "rgba(52, 211, 153, 0.18)", text: "#6EE7B7", rgb: "52, 211, 153" },
  amber: { main: "#F59E0B", soft: "rgba(245, 158, 11, 0.18)", text: "#FCD34D", rgb: "245, 158, 11" },
  violet: { main: "#A78BFA", soft: "rgba(167, 139, 250, 0.18)", text: "#DDD6FE", rgb: "167, 139, 250" },
  slate: { main: "#94A3B8", soft: "rgba(148, 163, 184, 0.15)", text: "#E2E8F0", rgb: "148, 163, 184" }
};

export const STAGE3_CSS = `
  .ww-root {
    position: relative;
    width: 1080px;
    height: 1920px;
    background: transparent;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif;
    color: #F8FAFC;
  }
  .ww-progress-track {
    position: absolute; top: 0; left: 0; width: 1080px; height: 4px;
    background: rgba(148, 163, 184, 0.18);
    z-index: 40;
  }
  .ww-progress-fill {
    height: 4px; width: 0%;
    background: linear-gradient(90deg, #38BDF8, #7DD3FC);
    box-shadow: 0 0 12px rgba(56, 189, 248, 0.75);
  }
  .ww-badge {
    position: absolute;
    padding: 8px 22px;
    border-radius: 999px;
    background: rgba(10, 15, 28, 0.86);
    font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 0.06em;
    white-space: nowrap;
    z-index: 25;
  }
  .ww-zone-slot {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    z-index: 20;
  }
  .ww-zone-slot.ww-slot-top {
    justify-content: flex-start;
  }
  .ww-zone-card {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
    overflow: hidden;
    will-change: transform, opacity;
  }
  .ww-variant-glass {
    width: 100%;
    max-height: 100%;
    border-radius: 22px;
    background: linear-gradient(180deg, rgba(11, 17, 32, 0.88), rgba(7, 10, 19, 0.90));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1.5px solid rgba(148, 163, 184, 0.24);
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    padding: 20px 26px;
  }
  .ww-variant-compact {
    width: fit-content;
    min-width: min(440px, 100%);
    max-width: 100%;
    max-height: 100%;
    border-radius: 20px;
    background: linear-gradient(180deg, rgba(10, 16, 30, 0.86), rgba(6, 10, 18, 0.90));
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1.5px solid rgba(148, 163, 184, 0.24);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    padding: 18px 34px;
    align-items: center;
    text-align: center;
  }
  .ww-variant-floating {
    width: fit-content;
    max-width: 100%;
    max-height: 100%;
    border-radius: 24px;
    background: radial-gradient(ellipse at center, rgba(6, 9, 18, 0.72) 0%, rgba(6, 9, 18, 0.36) 68%, rgba(6, 9, 18, 0) 100%);
    border: none;
    box-shadow: none;
    padding: 8px 26px 12px;
    align-items: center;
    text-align: center;
  }
  .ww-kicker {
    font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    margin-bottom: 6px;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
  }
  .ww-title {
    font-size: 44px;
    font-weight: 800;
    line-height: 1.12;
    letter-spacing: -0.02em;
    color: #F8FAFC;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.9);
  }
  .ww-subtitle {
    margin-top: 6px;
    font-size: 22px;
    font-weight: 500;
    color: #CBD5E1;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.85);
  }
  .ww-hairline {
    height: 2.5px;
    width: min(540px, 90%);
    margin-top: 12px;
    border-radius: 2px;
    transform-origin: center center;
  }
  .ww-math-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
  }
  .ww-math {
    font-family: "Times New Roman", Georgia, Cambria, serif;
    font-size: 48px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.01em;
    color: #F8FAFC;
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
    text-shadow: 0 3px 14px rgba(0, 0, 0, 0.88);
  }
  .ww-math-frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    vertical-align: middle;
    margin: 0 6px;
    font-size: 0.82em;
  }
  .ww-math-frac > span:first-child {
    border-bottom: 2.5px solid currentColor;
    padding: 0 6px 2px;
  }
  .ww-math-frac > span:last-child {
    padding: 2px 6px 0;
  }
  .ww-math-sup { font-size: 0.62em; vertical-align: super; margin-left: 1px; }
  .ww-math-sub { font-size: 0.62em; vertical-align: sub; margin-left: 1px; }
  .ww-math-cal { font-family: "Brush Script MT", Georgia, serif; font-style: italic; }
  .ww-math-hl {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 10px;
    border: 1px solid transparent;
    transform-origin: center center;
  }
  .ww-cap-wrap {
    position: absolute;
    left: 50%;
    width: 940px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    z-index: 35;
    pointer-events: none;
  }
  .ww-beat-chip {
    padding: 4px 14px;
    border-radius: 999px;
    background: rgba(10, 15, 28, 0.78);
    border: 1px solid rgba(56, 189, 248, 0.48);
    color: #7DD3FC;
    font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.09em;
  }
  .ww-cap-line {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 6px 15px;
    padding: 10px 20px;
    border-radius: 20px;
    background: radial-gradient(ellipse at center, rgba(6, 9, 18, 0.78) 0%, rgba(6, 9, 18, 0.42) 72%, rgba(6, 9, 18, 0) 100%);
  }
  .ww-word {
    font-size: 54px;
    font-weight: 800;
    line-height: 1.16;
    letter-spacing: -0.015em;
    display: inline-block;
    transform-origin: center bottom;
  }
`;

export function critDampedSpring(frameOffset, durationFrames = 14) {
  if (frameOffset <= 0) return 0;
  if (frameOffset >= durationFrames) return 1;
  const u = frameOffset / durationFrames;
  const a = 6.5;
  const raw = 1 - (1 + a * u) * Math.exp(-a * u);
  const norm = 1 - (1 + a) * Math.exp(-a);
  return Math.max(0, Math.min(1, raw / norm));
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readBraced(str, idx) {
  if (str[idx] !== "{") return { content: str[idx] || "", next: idx + 1 };
  let depth = 0;
  const start = idx + 1;
  for (let i = idx; i < str.length; i++) {
    if (str[i] === "{") depth++;
    else if (str[i] === "}") {
      depth--;
      if (depth === 0) return { content: str.slice(start, i), next: i + 1 };
    }
  }
  return { content: str.slice(start), next: str.length };
}

const MATH_SYMBOLS = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", theta: "θ",
  lambda: "λ", mu: "μ", pi: "π", sigma: "σ", phi: "φ", omega: "ω",
  Sigma: "Σ", Delta: "Δ", Omega: "Ω", Theta: "Θ", Pi: "Π",
  sum: "∑", prod: "∏", int: "∫", infty: "∞",
  to: "→", rightarrow: "→", mapsto: "↦",
  le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈",
  cdot: "·", times: "×", pm: "±", in: "∈", subset: "⊂", forall: "∀", exists: "∃"
};

/**
 * Deterministic styled-HTML + inline-SVG math formatter (zero CDN / zero .woff2 dependency).
 * Supports \frac{a}{b}, \sqrt{x}, \mathcal{O}, ^{sup}, _{sub}, \hl{id}{expr}, Greek/operators.
 */
export function renderMathMarkup(texSubset) {
  const src = String(texSubset || "");
  let out = "";
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\") {
      const m = src.slice(i + 1).match(/^[a-zA-Z]+/);
      if (!m) {
        out += escapeHtml(src[i + 1] || "");
        i += 2;
        continue;
      }
      const cmd = m[0];
      i += 1 + cmd.length;
      if (cmd === "frac") {
        const a = readBraced(src, i);
        const b = readBraced(src, a.next);
        i = b.next;
        out += `<span class="ww-math-frac"><span>${renderMathMarkup(a.content)}</span><span>${renderMathMarkup(b.content)}</span></span>`;
      } else if (cmd === "sqrt") {
        const arg = readBraced(src, i);
        i = arg.next;
        out += `<span style="display:inline-flex;align-items:center;"><span style="font-size:1.15em;margin-right:2px;">√</span><span style="border-top:2px solid currentColor;padding:1px 5px 0;">${renderMathMarkup(arg.content)}</span></span>`;
      } else if (cmd === "mathcal") {
        const arg = readBraced(src, i);
        i = arg.next;
        out += `<span class="ww-math-cal">${renderMathMarkup(arg.content)}</span>`;
      } else if (cmd === "text") {
        const arg = readBraced(src, i);
        i = arg.next;
        out += `<span style="font-family:Inter,-apple-system,sans-serif;font-style:normal;font-size:0.78em;">${escapeHtml(arg.content)}</span>`;
      } else if (cmd === "hl") {
        const idArg = readBraced(src, i);
        const exprArg = readBraced(src, idArg.next);
        i = exprArg.next;
        out += `<span class="ww-math-hl" data-hl-id="${escapeHtml(idArg.content)}">${renderMathMarkup(exprArg.content)}</span>`;
      } else if (cmd === "quad" || cmd === "qquad") {
        out += `<span style="display:inline-block;width:${cmd === "qquad" ? "1.6em" : "0.85em"};"></span>`;
      } else if (MATH_SYMBOLS[cmd]) {
        out += `<span>${MATH_SYMBOLS[cmd]}</span>`;
      } else {
        out += escapeHtml(cmd);
      }
    } else if (ch === "^" || ch === "_") {
      const isSup = ch === "^";
      const next = src[i + 1] === "{" ? readBraced(src, i + 1) : { content: src[i + 1] || "", next: i + 2 };
      i = next.next;
      out += `<span class="${isSup ? "ww-math-sup" : "ww-math-sub"}">${renderMathMarkup(next.content)}</span>`;
    } else if (ch === "{" || ch === "}") {
      i++;
    } else if (/[a-zA-Z]/.test(ch)) {
      out += `<span style="font-style:italic;">${ch}</span>`;
      i++;
    } else {
      out += escapeHtml(ch);
      i++;
    }
  }
  return out;
}

export function groupPhrases(words, maxWords = 5) {
  const out = [];
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    out.push({ words: buf, startSec: buf[0].start_sec, endSec: buf[buf.length - 1].end_sec });
    buf = [];
  };
  for (const w of words || []) {
    const prev = buf[buf.length - 1];
    if (prev && prev.beat_id !== w.beat_id) flush();
    buf.push(w);
    if (buf.length >= maxWords || /[.!?\u2014]$/.test(w.word)) flush();
  }
  flush();
  return out;
}

function resolveZoneRect(overlay, beats) {
  if (overlay.rect) return overlay.rect;
  const activeBeat = (beats || []).find((b) => b.id === overlay.beat_id) || (beats || [])[0];
  const archName = overlay.layout_archetype || activeBeat?.layout_archetype || "hero_with_deck";
  const arch = STAGE3_LAYOUTS[archName] || STAGE3_LAYOUTS.hero_with_deck;
  return arch[overlay.zone] || arch.lower_deck || arch.top_zone || { x: 64, y: 976, width: 952, height: 360 };
}

function resolveVariant(ov) {
  const explicit = ov.variant || ov.chrome || ov.props?.variant || ov.props?.chrome;
  if (explicit === "floating" || explicit === "compact" || explicit === "glass") return explicit;
  if (ov.type === "thesis_header") return "floating";
  if (ov.type === "metric_card" || ov.type === "equation") return "compact";
  if (ov.type === "truth_table" && (ov.props?.rows?.length || 0) <= 3) return "compact";
  return "glass";
}

function buildSmoothCurvePath(pts, smooth = true) {
  if (pts.length < 2) return "";
  if (!smooth || pts.length === 2) {
    let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
    return d;
  }
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  const tension = 0.22;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) * tension;
    const cp1y = p1[1] + (p2[1] - p0[1]) * tension;
    const cp2x = p2[0] - (p3[0] - p1[0]) * tension;
    const cp2y = p2[1] - (p3[1] - p1[1]) * tension;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

function parseNumericDisplay(displayStr, fallbackVal) {
  const s = String(displayStr ?? "");
  const m = s.match(/^(.*?)([-+]?\d+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const target = Number(m[2]);
  if (!Number.isFinite(target)) return null;
  const decimals = m[2].includes(".") ? m[2].split(".")[1].length : 0;
  return { prefix: m[1], target, decimals, suffix: m[3], fallback: fallbackVal };
}

function buildOverlayElement(ov, rect, uidPrefix) {
  const tone = TONE_COLORS[ov.tone] || TONE_COLORS.cyan;
  const props = ov.props || {};
  const variant = resolveVariant(ov);

  const slot = document.createElement("div");
  slot.className = `ww-zone-slot${ov.zone === "top_zone" ? " ww-slot-top" : ""}`;
  slot.style.left = `${rect.x}px`;
  slot.style.top = `${rect.y}px`;
  slot.style.width = `${rect.width}px`;
  slot.style.height = `${rect.height}px`;
  slot.style.display = "none";

  const el = document.createElement("div");
  el.className = `ww-zone-card ww-variant-${variant}`;
  if (ov.type === "line_chart" || ov.type === "split_card") {
    el.style.width = "100%";
    el.style.height = `${Math.min(rect.height, ov.type === "split_card" ? rect.height : 330)}px`;
  }
  slot.appendChild(el);

  const animRefs = {
    kind: ov.type,
    variant,
    staggerEls: [],
    paths: [],
    dots: [],
    clips: [],
    readouts: [],
    bars: [],
    counters: [],
    hlSpans: [],
    rows: []
  };

  if (ov.type === "thesis_header") {
    el.innerHTML = `
      ${props.kicker ? `<div class="ww-kicker" data-stagger="0" style="color:${tone.text}">${escapeHtml(props.kicker)}</div>` : ""}
      <div class="ww-title" data-stagger="1">${escapeHtml(props.title || ov.content || "")}</div>
      ${props.subtitle ? `<div class="ww-subtitle" data-stagger="2">${escapeHtml(props.subtitle)}</div>` : ""}
      <div class="ww-hairline" style="background:linear-gradient(90deg, transparent, ${tone.main}, transparent);"></div>
    `;
    animRefs.hairline = el.querySelector(".ww-hairline");
    animRefs.staggerEls = Array.from(el.querySelectorAll("[data-stagger]"));
  } else if (ov.type === "equation") {
    const tex = props.tex || ov.content || "";
    el.innerHTML = `
      <div class="ww-math-wrap">
        ${props.label ? `<div class="ww-kicker" data-stagger="0" style="color:${tone.text};margin-bottom:0;">${escapeHtml(props.label)}</div>` : ""}
        <div class="ww-math" data-stagger="1">${renderMathMarkup(tex)}</div>
        ${props.note ? `<div class="ww-subtitle" data-stagger="2" style="font-size:20px;margin-top:0;">${escapeHtml(props.note)}</div>` : ""}
      </div>
    `;
    animRefs.hlSpans = Array.from(el.querySelectorAll(".ww-math-hl"));
    animRefs.staggerEls = Array.from(el.querySelectorAll("[data-stagger]"));
  } else if (ov.type === "line_chart") {
    const chartH = Math.min(rect.height, 330);
    const w = Math.max(300, rect.width - 52);
    const h = Math.max(150, chartH - 86);
    const padL = 42;
    const padR = 26;
    const padT = 22;
    const padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const seriesList =
      Array.isArray(props.series) && props.series.length > 0
        ? props.series
        : [{ label: "Curve", color: tone.main, points: [[0, 0.05], [0.3, 0.12], [0.6, 0.35], [0.85, 0.72], [1, 1]] }];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of seriesList) {
      for (const [px, py] of s.points || []) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    if (!Number.isFinite(minX)) { minX = 0; maxX = 1; minY = 0; maxY = 1; }
    const spanX = Math.max(1e-5, maxX - minX);
    const spanY = Math.max(1e-5, maxY - minY);

    const header = document.createElement("div");
    header.setAttribute("data-stagger", "0");
    header.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;width:100%;";
    header.innerHTML = `<div class="ww-kicker" style="color:${tone.text};margin:0;">${escapeHtml(props.title || "SCALING CURVE")}</div>
      <div style="display:flex;gap:14px;font-family:Menlo,Monaco,monospace;font-size:16px;">${seriesList
        .map((s) => `<span style="color:${escapeHtml(s.color || tone.main)}">● ${escapeHtml(s.label || "")}</span>`)
        .join("")}</div>`;
    el.appendChild(header);
    animRefs.staggerEls.push(header);

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("width", String(w));
    svg.setAttribute("height", String(h));
    svg.style.overflow = "visible";

    const defs = document.createElementNS(ns, "defs");
    svg.appendChild(defs);

    for (let g = 0; g <= 3; g++) {
      const gy = padT + (g / 3) * plotH;
      const gl = document.createElementNS(ns, "line");
      gl.setAttribute("x1", String(padL));
      gl.setAttribute("x2", String(padL + plotW));
      gl.setAttribute("y1", gy.toFixed(1));
      gl.setAttribute("y2", gy.toFixed(1));
      gl.setAttribute("stroke", "rgba(148,163,184,0.16)");
      gl.setAttribute("stroke-width", "1");
      svg.appendChild(gl);
    }

    const baseLineY = padT + plotH;
    seriesList.forEach((s, sIdx) => {
      const rawPts = s.points || [];
      const pts = rawPts.map(([px, py]) => [
        padL + ((px - minX) / spanX) * plotW,
        padT + (1 - (py - minY) / spanY) * plotH
      ]);
      if (pts.length < 2) return;
      const sColor = s.color || tone.main;
      const curveD = buildSmoothCurvePath(pts, props.smooth !== false);
      const areaD = `${curveD} L ${pts[pts.length - 1][0].toFixed(2)} ${baseLineY.toFixed(2)} L ${pts[0][0].toFixed(2)} ${baseLineY.toFixed(2)} Z`;

      const gradId = `${uidPrefix}_grad_${sIdx}`;
      const clipId = `${uidPrefix}_clip_${sIdx}`;
      const lg = document.createElementNS(ns, "linearGradient");
      lg.setAttribute("id", gradId);
      lg.setAttribute("x1", "0");
      lg.setAttribute("y1", "0");
      lg.setAttribute("x2", "0");
      lg.setAttribute("y2", "1");
      const st1 = document.createElementNS(ns, "stop");
      st1.setAttribute("offset", "0%");
      st1.setAttribute("stop-color", sColor);
      st1.setAttribute("stop-opacity", "0.34");
      const st2 = document.createElementNS(ns, "stop");
      st2.setAttribute("offset", "100%");
      st2.setAttribute("stop-color", sColor);
      st2.setAttribute("stop-opacity", "0.0");
      lg.append(st1, st2);
      defs.appendChild(lg);

      const cp = document.createElementNS(ns, "clipPath");
      cp.setAttribute("id", clipId);
      const cpRect = document.createElementNS(ns, "rect");
      cpRect.setAttribute("x", String(padL));
      cpRect.setAttribute("y", "0");
      cpRect.setAttribute("width", "0");
      cpRect.setAttribute("height", String(h));
      cp.appendChild(cpRect);
      defs.appendChild(cp);

      if (props.fill !== false) {
        const areaPath = document.createElementNS(ns, "path");
        areaPath.setAttribute("d", areaD);
        areaPath.setAttribute("fill", `url(#${gradId})`);
        areaPath.setAttribute("clip-path", `url(#${clipId})`);
        svg.appendChild(areaPath);
        animRefs.clips.push({ el: cpRect, padL, plotW });
      } else {
        animRefs.clips.push(null);
      }

      const pEl = document.createElementNS(ns, "path");
      pEl.setAttribute("d", curveD);
      pEl.setAttribute("fill", "none");
      pEl.setAttribute("stroke", sColor);
      pEl.setAttribute("stroke-width", "4");
      pEl.setAttribute("stroke-linecap", "round");
      pEl.setAttribute("stroke-linejoin", "round");
      svg.appendChild(pEl);

      let polyLen = 0;
      for (let i = 1; i < pts.length; i++) polyLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      animRefs.paths.push({ el: pEl, fallbackLen: polyLen, pts, rawPts });

      const haloDot = document.createElementNS(ns, "circle");
      haloDot.setAttribute("r", "12");
      haloDot.setAttribute("fill", sColor);
      haloDot.setAttribute("fill-opacity", "0.24");
      svg.appendChild(haloDot);

      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("r", "6");
      dot.setAttribute("fill", "#F8FAFC");
      dot.setAttribute("stroke", sColor);
      dot.setAttribute("stroke-width", "3");
      svg.appendChild(dot);

      const readoutG = document.createElementNS(ns, "g");
      const roRect = document.createElementNS(ns, "rect");
      roRect.setAttribute("height", "24");
      roRect.setAttribute("rx", "6");
      roRect.setAttribute("fill", "rgba(7, 11, 22, 0.90)");
      roRect.setAttribute("stroke", sColor);
      roRect.setAttribute("stroke-width", "1.2");
      const roText = document.createElementNS(ns, "text");
      roText.setAttribute("fill", "#F8FAFC");
      roText.setAttribute("font-family", "Menlo, Monaco, monospace");
      roText.setAttribute("font-size", "13");
      roText.setAttribute("font-weight", "700");
      readoutG.append(roRect, roText);
      svg.appendChild(readoutG);

      animRefs.dots.push({ el: dot, halo: haloDot, pts, rawPts, unit: s.unit || props.unit || "" });
      animRefs.readouts.push({ g: readoutG, rect: roRect, text: roText, svgW: w, padT });
    });
    el.appendChild(svg);
  } else if (ov.type === "bar_compare") {
    const items = Array.isArray(props.items) ? props.items : [];
    const maxVal = Math.max(1e-5, ...items.map((it) => Number(it.max ?? it.value ?? 1)));
    el.innerHTML = `<div class="ww-kicker" data-stagger="0" style="color:${tone.text};margin-bottom:12px;">${escapeHtml(props.title || "COMPARISON")}</div>`;
    animRefs.staggerEls.push(el.querySelector("[data-stagger]"));
    items.forEach((it, idx) => {
      const itTone = TONE_COLORS[it.tone] || tone;
      const row = document.createElement("div");
      row.setAttribute("data-stagger", String(idx + 1));
      row.style.cssText = "margin-bottom:14px;width:100%;";
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:700;margin-bottom:6px;">
          <span>${escapeHtml(it.label || "")}</span>
          <span class="ww-bar-val" style="font-family:Menlo,Monaco,monospace;color:${itTone.text}">${escapeHtml(it.display ?? String(it.value ?? ""))}</span>
        </div>
        <div style="width:100%;height:14px;border-radius:999px;background:rgba(148,163,184,0.16);overflow:hidden;">
          <div class="ww-bar-fill" style="height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg, ${itTone.main}, ${itTone.text});box-shadow:0 0 12px ${itTone.soft};"></div>
        </div>
      `;
      const fillEl = row.querySelector(".ww-bar-fill");
      const valEl = row.querySelector(".ww-bar-val");
      const targetPct = Math.max(2, Math.min(100, (Number(it.value ?? 0) / maxVal) * 100));
      const parsedVal = parseNumericDisplay(it.display ?? String(it.value ?? ""), Number(it.value ?? 0));
      animRefs.bars.push({ el: fillEl, valEl, targetPct, parsedVal, rawDisplay: it.display ?? String(it.value ?? ""), idx });
      animRefs.staggerEls.push(row);
      el.appendChild(row);
    });
  } else if (ov.type === "metric_card") {
    el.innerHTML = `
      <div class="ww-kicker" data-stagger="0" style="color:${tone.text}">${escapeHtml(props.title || "TELEMETRY")}</div>
      <div data-stagger="1" style="display:flex;align-items:baseline;justify-content:center;gap:12px;">
        <div class="ww-counter" style="font-family:Menlo,Monaco,monospace;font-size:66px;font-weight:800;color:#F8FAFC;text-shadow:0 4px 18px rgba(0,0,0,0.8);">${escapeHtml(props.value ?? "0")}</div>
        ${props.unit ? `<div style="font-size:26px;font-weight:700;color:${tone.main}">${escapeHtml(props.unit)}</div>` : ""}
      </div>
      ${props.caption ? `<div class="ww-subtitle" data-stagger="2">${escapeHtml(props.caption)}</div>` : ""}
    `;
    animRefs.staggerEls = Array.from(el.querySelectorAll("[data-stagger]"));
    const numVal = Number(props.numericValue);
    if (Number.isFinite(numVal)) {
      animRefs.counters.push({
        el: el.querySelector(".ww-counter"),
        from: Number(props.fromValue ?? 0),
        to: numVal,
        decimals: Number(props.decimals ?? 0),
        suffix: String(props.suffix || "")
      });
    }
  } else if (ov.type === "truth_table") {
    const headers = Array.isArray(props.headers) ? props.headers : [];
    const rows = Array.isArray(props.rows) ? props.rows : [];
    el.innerHTML = `
      ${props.title ? `<div class="ww-kicker" data-stagger="0" style="color:${tone.text};margin-bottom:8px;">${escapeHtml(props.title)}</div>` : ""}
      <div data-stagger="1" style="display:grid;grid-template-columns:repeat(${Math.max(1, headers.length || 3)},1fr);gap:8px;width:100%;font-family:Menlo,Monaco,monospace;font-size:19px;">
        ${headers.map((h) => `<div style="color:#94A3B8;font-weight:700;padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,0.22);">${escapeHtml(h)}</div>`).join("")}
      </div>
    `;
    animRefs.staggerEls = Array.from(el.querySelectorAll("[data-stagger]"));
    rows.forEach((r, rIdx) => {
      const rowEl = document.createElement("div");
      rowEl.dataset.rowIdx = String(rIdx);
      rowEl.setAttribute("data-stagger", String(rIdx + 2));
      rowEl.style.cssText = `display:grid;grid-template-columns:repeat(${Math.max(1, r.length)},1fr);gap:8px;width:100%;padding:8px 10px;border-radius:10px;font-family:Menlo,Monaco,monospace;font-size:20px;margin-top:4px;box-sizing:border-box;`;
      rowEl.innerHTML = r.map((cell) => `<span>${escapeHtml(cell)}</span>`).join("");
      animRefs.rows.push({ el: rowEl, active: rIdx === props.activeRow, color: tone.soft, border: tone.main });
      animRefs.staggerEls.push(rowEl);
      el.appendChild(rowEl);
    });
  } else if (ov.type === "split_card") {
    const left = props.left || {};
    const right = props.right || {};
    const lTone = TONE_COLORS[left.tone || "red"] || TONE_COLORS.red;
    const rTone = TONE_COLORS[right.tone || "mint"] || TONE_COLORS.mint;
    el.style.padding = "18px";
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;height:100%;width:100%;">
        <div data-stagger="0" style="border-radius:16px;padding:20px;background:${lTone.soft};border:1.5px solid ${lTone.main};display:flex;flex-direction:column;justify-content:space-between;">
          <div class="ww-kicker" style="color:${lTone.text};margin:0;">${escapeHtml(left.badge || "NAIVE")}</div>
          <div style="font-size:32px;font-weight:800;">${escapeHtml(left.title || "")}</div>
          <div style="font-family:Menlo,Monaco,monospace;font-size:44px;font-weight:800;color:${lTone.text}">${escapeHtml(left.value || "")}</div>
          <div style="font-size:20px;color:#CBD5E1;">${escapeHtml(left.detail || "")}</div>
        </div>
        <div data-stagger="1" style="border-radius:16px;padding:20px;background:${rTone.soft};border:1.5px solid ${rTone.main};display:flex;flex-direction:column;justify-content:space-between;">
          <div class="ww-kicker" style="color:${rTone.text};margin:0;">${escapeHtml(right.badge || "OPTIMAL")}</div>
          <div style="font-size:32px;font-weight:800;">${escapeHtml(right.title || "")}</div>
          <div style="font-family:Menlo,Monaco,monospace;font-size:44px;font-weight:800;color:${rTone.text}">${escapeHtml(right.value || "")}</div>
          <div style="font-size:20px;color:#CBD5E1;">${escapeHtml(right.detail || "")}</div>
        </div>
      </div>
    `;
    animRefs.staggerEls = Array.from(el.querySelectorAll("[data-stagger]"));
  }

  return { ov, slot, el, rect, animRefs, tone };
}

function interpolatePolyline(pts, u) {
  if (!pts || pts.length === 0) return [0, 0];
  if (u <= 0) return pts[0];
  if (u >= 1) return pts[pts.length - 1];
  const lens = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(total);
  }
  const target = u * total;
  for (let i = 1; i < lens.length; i++) {
    if (lens[i] >= target) {
      const seg = Math.max(1e-5, lens[i] - lens[i - 1]);
      const k = (target - lens[i - 1]) / seg;
      return [
        pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k
      ];
    }
  }
  return pts[pts.length - 1];
}

function interpolateRawY(rawPts, u) {
  if (!rawPts || rawPts.length === 0) return 0;
  if (u <= 0) return rawPts[0][1];
  if (u >= 1) return rawPts[rawPts.length - 1][1];
  const f = u * (rawPts.length - 1);
  const idx = Math.floor(f);
  const k = f - idx;
  const a = rawPts[idx][1];
  const b = rawPts[Math.min(rawPts.length - 1, idx + 1)][1];
  return a + (b - a) * k;
}

export function mountStage3(rootEl, data) {
  const fps = data.fps || 60;
  const totalDurationSec = Number(data.totalDurationSec || 40);
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * fps));
  const phrases = groupPhrases(data.words || [], 5);

  rootEl.innerHTML = "";
  rootEl.className = "ww-root";

  const pTrack = document.createElement("div");
  pTrack.className = "ww-progress-track";
  const pFill = document.createElement("div");
  pFill.className = "ww-progress-fill";
  pTrack.appendChild(pFill);
  rootEl.appendChild(pTrack);

  // Mount zone overlays once inside zone-slot wrappers
  const overlayLayer = document.createElement("div");
  const beatsWithOverlays = new Set();
  const overlayItems = (data.zoneOverlays || []).map((ov, idx) => {
    if (ov.beat_id != null) beatsWithOverlays.add(ov.beat_id);
    const rect = resolveZoneRect(ov, data.beats);
    const built = buildOverlayElement(ov, rect, `ov_${idx}`);
    overlayLayer.appendChild(built.slot);
    return built;
  });
  rootEl.appendChild(overlayLayer);

  // Mount legacy HUD badges once (suppressed automatically whenever zone_overlays frame a beat)
  const badgeLayer = document.createElement("div");
  const badgeItems = (data.hudBadges || []).map((b) => {
    const accent =
      b.tone === "red"
        ? "#FF4D5A"
        : b.tone === "mint"
          ? "#34D399"
          : b.tone === "cyan"
            ? "#38BDF8"
            : "rgba(148,163,184,0.45)";
    const div = document.createElement("div");
    div.className = "ww-badge";
    div.textContent = b.text;
    div.style.left = `${b.x ?? 540}px`;
    div.style.top = `${b.y ?? 154}px`;
    div.style.border = `1.5px solid ${accent}`;
    div.style.color = b.tone === "cyan" ? "#7DD3FC" : "#F8FAFC";
    div.style.display = "none";
    badgeLayer.appendChild(div);
    return { b, div };
  });
  rootEl.appendChild(badgeLayer);

  // Mount caption container once
  const capWrap = document.createElement("div");
  capWrap.className = "ww-cap-wrap";
  capWrap.style.display = "none";
  const beatChip = document.createElement("div");
  beatChip.className = "ww-beat-chip";
  const capLine = document.createElement("div");
  capLine.className = "ww-cap-line";
  capWrap.append(beatChip, capLine);
  rootEl.appendChild(capWrap);

  return {
    fps,
    totalDurationSec,
    totalFrames,
    phrases,
    beats: data.beats || [],
    defaultArchetype: data.layoutArchetype || "hero_with_deck",
    pFill,
    overlayItems,
    beatsWithOverlays,
    badgeItems,
    capWrap,
    beatChip,
    capLine,
    lastPhraseIdx: -2,
    wordSpans: []
  };
}

export function updateStage3AtFrame(handle, frame) {
  const { fps, totalDurationSec, totalFrames, phrases, beats, defaultArchetype } = handle;
  const t = frame / fps;
  const pct = Math.max(0, Math.min(100, (frame / Math.max(1, totalFrames - 1)) * 100));
  handle.pFill.style.width = `${pct.toFixed(3)}%`;

  const activeBeat = beats.find((b) => t >= b.start_sec && t < b.end_sec) || beats[beats.length - 1];
  const activeArch = activeBeat?.layout_archetype || defaultArchetype;
  let hasActiveZoneOverlay = false;
  let maxLowerZoneBottom = 0;

  // Update zone_overlays
  for (const item of handle.overlayItems) {
    const { ov, slot, el, rect, animRefs, tone } = item;
    if (t < ov.start_sec || t >= ov.end_sec) {
      slot.style.display = "none";
      continue;
    }
    hasActiveZoneOverlay = true;
    slot.style.display = "flex";
    const enterF = Math.round(ov.start_sec * fps);
    const exitF = Math.round(ov.end_sec * fps);
    const spr = critDampedSpring(frame - enterF, 15);
    const fadeOut = frame >= exitF - 8 ? Math.max(0, (exitF - frame) / 8) : 1;
    el.style.opacity = (spr * fadeOut).toFixed(3);
    el.style.transform = `translateY(${((1 - spr) * 16).toFixed(2)}px) scale(${(0.97 + 0.03 * spr).toFixed(3)})`;

    if (ov.zone !== "top_zone" && rect.y + rect.height > 700) {
      const actualRect = el.getBoundingClientRect();
      const cardBot = actualRect.height > 0 ? Math.min(rect.y + rect.height, actualRect.bottom) : rect.y + rect.height;
      if (cardBot > maxLowerZoneBottom) maxLowerZoneBottom = cardBot;
    }

    // Staggered child reveals
    animRefs.staggerEls.forEach((child, cIdx) => {
      const cSpr = critDampedSpring(frame - enterF - cIdx * 3, 13);
      child.style.opacity = cSpr.toFixed(3);
      child.style.transform = `translateY(${((1 - cSpr) * 10).toFixed(2)}px)`;
    });

    const span = Math.max(0.2, ov.end_sec - ov.start_sec);
    const prog = Math.max(0, Math.min(1, (t - ov.start_sec) / Math.min(span * 0.72, 1.8)));

    if (animRefs.hairline) {
      animRefs.hairline.style.transform = `scaleX(${spr.toFixed(3)})`;
    }

    for (let i = 0; i < animRefs.paths.length; i++) {
      const p = animRefs.paths[i];
      const len = typeof p.el.getTotalLength === "function" ? Math.max(1, p.el.getTotalLength()) : p.fallbackLen;
      p.el.setAttribute("stroke-dasharray", len.toFixed(1));
      p.el.setAttribute("stroke-dashoffset", (len * (1 - prog)).toFixed(1));

      const dot = animRefs.dots[i];
      let dx = 0;
      let dy = 0;
      if (typeof p.el.getPointAtLength === "function") {
        const pt = p.el.getPointAtLength(len * prog);
        dx = pt.x;
        dy = pt.y;
      } else if (dot) {
        [dx, dy] = interpolatePolyline(dot.pts, prog);
      }

      if (dot) {
        dot.el.setAttribute("cx", dx.toFixed(1));
        dot.el.setAttribute("cy", dy.toFixed(1));
        dot.halo.setAttribute("cx", dx.toFixed(1));
        dot.halo.setAttribute("cy", dy.toFixed(1));
        const clip = animRefs.clips[i];
        if (clip) {
          clip.el.setAttribute("width", Math.max(0, dx - clip.padL).toFixed(1));
        }
        const ro = animRefs.readouts[i];
        if (ro) {
          const val = interpolateRawY(dot.rawPts, prog);
          const formatted = Math.abs(val) >= 100 ? val.toFixed(0) : Math.abs(val) >= 10 ? val.toFixed(1) : val.toFixed(2);
          const label = `${formatted}${dot.unit ? " " + dot.unit : ""}`;
          ro.text.textContent = label;
          const bw = Math.max(46, label.length * 8.4 + 14);
          const bx = Math.max(4, Math.min(ro.svgW - bw - 4, dx - bw * 0.5));
          const above = i % 2 === 0;
          const by = above ? Math.max(2, dy - 34) : Math.min(ro.padT + 140, dy + 12);
          ro.rect.setAttribute("x", bx.toFixed(1));
          ro.rect.setAttribute("y", by.toFixed(1));
          ro.rect.setAttribute("width", bw.toFixed(1));
          ro.text.setAttribute("x", (bx + 7).toFixed(1));
          ro.text.setAttribute("y", (by + 16.5).toFixed(1));
          ro.g.setAttribute("opacity", spr.toFixed(2));
        }
      }
    }

    for (const bar of animRefs.bars) {
      const bSpr = critDampedSpring(frame - enterF - bar.idx * 4, 15);
      bar.el.style.width = `${(bar.targetPct * bSpr).toFixed(2)}%`;
      if (bar.parsedVal && bar.valEl) {
        const curNum = bar.parsedVal.target * bSpr;
        bar.valEl.textContent = `${bar.parsedVal.prefix}${curNum.toFixed(bar.parsedVal.decimals)}${bar.parsedVal.suffix}`;
      }
    }

    for (const c of animRefs.counters) {
      const val = c.from + (c.to - c.from) * spr;
      c.el.textContent = `${val.toFixed(c.decimals)}${c.suffix}`;
    }

    const hlSpr =
      ov.highlight_sec != null && t >= ov.highlight_sec
        ? critDampedSpring(frame - Math.round(ov.highlight_sec * fps), 14)
        : 0;
    for (const spanEl of animRefs.hlSpans) {
      if (hlSpr > 0.01) {
        const sweepPos = hlSpr * 140 - 20;
        spanEl.style.color = tone.main;
        spanEl.style.background = `linear-gradient(110deg, rgba(${tone.rgb}, ${(0.2 * hlSpr).toFixed(3)}) ${Math.max(0, sweepPos - 25).toFixed(1)}%, rgba(255,255,255,${(0.32 * (1 - hlSpr * 0.65)).toFixed(3)}) ${sweepPos.toFixed(1)}%, rgba(${tone.rgb}, ${(0.2 * hlSpr).toFixed(3)}) ${Math.min(100, sweepPos + 25).toFixed(1)}%)`;
        spanEl.style.borderColor = `rgba(${tone.rgb}, ${(0.65 * hlSpr).toFixed(3)})`;
        spanEl.style.boxShadow = `0 0 ${(18 * hlSpr).toFixed(1)}px rgba(${tone.rgb}, ${(0.42 * hlSpr).toFixed(3)})`;
        spanEl.style.transform = `scale(${(1 + 0.045 * hlSpr).toFixed(3)})`;
      } else {
        spanEl.style.color = "#F8FAFC";
        spanEl.style.background = "transparent";
        spanEl.style.borderColor = "transparent";
        spanEl.style.boxShadow = "none";
        spanEl.style.transform = "scale(1)";
      }
    }

    for (const r of animRefs.rows) {
      const activeNow = r.active && prog > 0.42;
      r.el.style.background = activeNow ? r.color : "transparent";
      r.el.style.border = activeNow ? `1px solid ${r.border}` : "1px solid transparent";
      r.el.style.borderLeft = activeNow ? `4px solid ${r.border}` : "1px solid transparent";
    }
  }

  const beatHasOverlays =
    hasActiveZoneOverlay || (activeBeat && activeBeat.id != null && handle.beatsWithOverlays.has(activeBeat.id));

  // Suppress legacy HUD badges whenever zone_overlays frame the beat
  for (const { b, div } of handle.badgeItems) {
    if (beatHasOverlays || t < b.start_sec || t >= b.end_sec) {
      div.style.display = "none";
      continue;
    }
    div.style.display = "block";
    const enterF = Math.round(b.start_sec * fps);
    const exitF = Math.round(b.end_sec * fps);
    const spr = critDampedSpring(frame - enterF, 14);
    const fadeOut = frame >= exitF - 8 ? Math.max(0, (exitF - frame) / 8) : 1;
    div.style.opacity = (spr * fadeOut).toFixed(3);
    div.style.transform = `translate(-50%, -50%) translateY(${((1 - spr) * 10).toFixed(2)}px) scale(${(0.95 + 0.05 * spr).toFixed(3)})`;
  }

  // Update active caption phrase
  let activeIdx = -1;
  for (let i = 0; i < phrases.length; i++) {
    const p = phrases[i];
    const nextStart = i + 1 < phrases.length ? phrases[i + 1].startSec : totalDurationSec + 0.5;
    const tailHold = Math.min(p.endSec + 0.22, nextStart);
    if (t >= p.startSec - 0.04 && t < tailHold) {
      activeIdx = i;
      break;
    }
  }

  if (activeIdx === -1) {
    handle.capWrap.style.display = "none";
    handle.lastPhraseIdx = -1;
    return;
  }

  const activePhrase = phrases[activeIdx];
  handle.capWrap.style.display = "flex";
  const phraseSpr = critDampedSpring(frame - Math.round(activePhrase.startSec * fps), 14);
  handle.capWrap.style.opacity = phraseSpr.toFixed(3);
  handle.capWrap.style.transform = `translate(-50%, -50%) translateY(${((1 - phraseSpr) * 12).toFixed(2)}px)`;

  if (activeBeat?.label && activeArch !== "equation_focus" && !beatHasOverlays) {
    handle.beatChip.style.display = "block";
    handle.beatChip.textContent = String(activeBeat.label).toUpperCase();
  } else {
    handle.beatChip.style.display = "none";
  }

  if (handle.lastPhraseIdx !== activeIdx) {
    handle.lastPhraseIdx = activeIdx;
    handle.capLine.innerHTML = "";
    handle.wordSpans = activePhrase.words.map((w) => {
      const span = document.createElement("span");
      span.className = "ww-word";
      span.textContent = w.word;
      handle.capLine.appendChild(span);
      return { w, span };
    });
  }

  for (const { w, span } of handle.wordSpans) {
    const wSpr = critDampedSpring(frame - Math.round(w.start_sec * fps), 10);
    const isActive = t >= w.start_sec && t < w.end_sec;
    const isSpoken = t >= w.end_sec;
    span.style.color = isActive ? "#38BDF8" : isSpoken ? "#F8FAFC" : w.highlight ? "#E0F2FE" : "rgba(248, 250, 252, 0.72)";
    span.style.transform = `scale(${(isActive ? 1 + 0.09 * wSpr : 1).toFixed(3)})`;
    span.style.textShadow = isActive
      ? "0 0 22px rgba(56, 189, 248, 0.72), 0 4px 14px rgba(0,0,0,0.9)"
      : "0 3px 12px rgba(0,0,0,0.9)";
  }

  // Enforce >= 24px caption clearance below lower_deck / lower_stage while staying above y=1580
  if (activeBeat?.caption_slot === "split_seam") {
    handle.capWrap.style.top = "960px";
  } else {
    const capH = handle.capWrap.offsetHeight || 96;
    const minCapTop = maxLowerZoneBottom > 0 ? maxLowerZoneBottom + 24 : 1360;
    const desiredCenter = Math.max(1420, minCapTop + capH * 0.5);
    const clampedCenter = Math.min(1568 - capH * 0.5, desiredCenter);
    handle.capWrap.style.top = `${clampedCenter.toFixed(1)}px`;
  }
}
