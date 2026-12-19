/**
 * Generates `src/styles/dark-generated.css` from the feature stylesheets.
 *
 * Most of the app's CSS was written for the light theme with literal colours.
 * Rather than hand-writing a dark override for every component, this script
 * walks every rule, converts its literal colours into dark-palette equivalents
 * (property-aware: text vs background vs border vs shadow) and emits the same
 * rule scoped under `html[data-theme="dark"]`.
 *
 * Design tokens and feature-level custom properties are curated by hand in
 * `src/styles/dark.css`, which is imported before this generated file.
 *
 * Run with: node scripts/generate-dark-css.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, "../src");
const outFile = path.resolve(srcDir, "styles/dark-generated.css");

// Stylesheets that already live on dark surfaces or are managed by hand.
const SKIP_FILES = new Set([
  "styles/variables.css",
  "styles/auth.css",
  "styles/dark.css",
  "styles/dark-generated.css",
  "styles/dark-overrides.css",
  // The 404 screen deliberately uses the same light brand palette in both modes.
  "shared/pages/NotFoundPage.css",
]);

function walkCss(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(full, acc);
    else if (entry.name.endsWith(".css")) acc.push(full);
  }
  return acc;
}

/* ------------------------------------------------------------------ */
/* Colour parsing / formatting                                         */
/* ------------------------------------------------------------------ */

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) {
    h = [...h].map((c) => c + c).join("");
  }
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, a };
}

function rgbToHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
    }
  }
  return { h, s, l };
}

function hslToRgb({ h, s, l }) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function formatColor({ r, g, b, a }) {
  const rr = Math.round(r);
  const gg = Math.round(g);
  const bb = Math.round(b);
  if (a >= 0.995) {
    return (
      "#" +
      [rr, gg, bb].map((v) => v.toString(16).padStart(2, "0")).join("")
    );
  }
  const alpha = Math.round(a * 1000) / 1000;
  return `rgba(${rr}, ${gg}, ${bb}, ${alpha})`;
}

const COLOR_RE =
  /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*[^)]+\)|\b(?:white|black)\b/g;

function parseColor(token) {
  const lower = token.toLowerCase();
  if (lower === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (lower === "black") return { r: 0, g: 0, b: 0, a: 1 };
  if (token.startsWith("#")) {
    const hex = token.slice(1);
    if (![3, 4, 6, 8].includes(hex.length)) return null;
    return hexToRgb(token);
  }
  const inner = token.slice(token.indexOf("(") + 1, -1).trim();
  let parts;
  let alpha = 1;
  if (inner.includes(",")) {
    parts = inner.split(",").map((p) => p.trim());
    if (parts.length === 4) alpha = parseAlpha(parts[3]);
  } else {
    const [rgbPart, alphaPart] = inner.split("/").map((p) => p.trim());
    parts = rgbPart.split(/\s+/).map((p) => p.trim());
    if (alphaPart) alpha = parseAlpha(alphaPart);
  }
  if (parts.length < 3) return null;
  const channel = (v) =>
    v.endsWith("%") ? Math.round((parseFloat(v) / 100) * 255) : parseFloat(v);
  return {
    r: channel(parts[0]),
    g: channel(parts[1]),
    b: channel(parts[2]),
    a: alpha,
  };
}

function parseAlpha(v) {
  return v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v);
}

/* ------------------------------------------------------------------ */
/* Property-aware palette transforms                                   */
/* ------------------------------------------------------------------ */

// Core dark palette (matches styles/variables.css dark tokens).
const DARK_TEXT = { r: 247, g: 238, b: 242 };
const DARK_MUTED = { r: 200, g: 178, b: 189 };
const DARK_CREAM = { r: 255, g: 244, b: 222 };
const DARK_PINK = { r: 255, g: 192, b: 222 };

function transformText(c, forceLight = false) {
  const { h, s, l } = rgbToHsl(c);
  if (!forceLight && l >= 0.68) {
    // Already light text (cream / white / pastel) — keep it.
    return c;
  }
  if (l >= 0.68 && c.a >= 0.9) return c;
  // Neutral graphite / plum tints become soft cream.
  const neutral = s < 0.18 && !(h > 300 && h < 350 && s < 0.4);
  if (neutral) {
    const target = l < 0.3 ? DARK_TEXT : DARK_MUTED;
    return { ...target, a: c.a };
  }
  // Low-saturation plum/mauve inks become muted body copy.
  if (s < 0.34 && l < 0.55) {
    const target = {
      ...hslToRgb({ h: 328, s: clamp(s * 0.7, 0.12, 0.24), l: 0.72 }),
      a: c.a,
    };
    return target;
  }
  // Coloured accents keep their hue, lifted to a readable pastel on plum.
  let nl;
  if (l < 0.2) nl = 0.94;
  else if (l < 0.34) nl = 0.82 - (l - 0.2) * 0.25;
  else nl = 0.78 - (l - 0.34) * 0.35;
  nl = clamp(nl, 0.68, 0.94);
  const ns = clamp(s, 0.24, 0.68);
  if (l < 0.18 && s < 0.5) {
    return { ...DARK_TEXT, a: c.a };
  }
  return { ...hslToRgb({ h, s: ns, l: nl }), a: c.a };
}

function darkSurfaceFor(c) {
  // Maps a light surface fill to a tinted dark plum surface.
  const { h, s, l } = rgbToHsl(c);
  const alpha = c.a;
  if (l > 0.985 && s < 0.12) {
    return { ...hslToRgb({ h: 322, s: 0.13, l: 0.155 }), a: alpha };
  }
  if (s < 0.08) {
    // Warm cream / off-white pages
    const targetL = l > 0.94 ? 0.13 : l > 0.88 ? 0.185 : 0.21;
    return {
      ...hslToRgb({ h: 320, s: 0.16, l: targetL }),
      a: alpha,
    };
  }
  // Coloured tints (pinks, lavenders, mints, creams, blues) become
  // desaturated deep-plum tints so the identity reads as plum/berry.
  // Brand hues (berry/pink/lavender) keep their hue; other hues are heavily
  // desaturated so yellow/mint/sky tints read as warm plum instead of brown
  // or olive.
  const brandHue = h >= 270 || h <= 12 || h >= 340;
  const nh = brandHue ? h : 330;
  const ns = brandHue
    ? clamp(s * 0.55, 0.18, 0.42)
    : clamp(s * 0.2, 0.08, 0.2);
  const nl =
    l > 0.9 ? 0.185 : l > 0.8 ? 0.21 : l > 0.68 ? 0.235 : 0.2;
  return { ...hslToRgb({ h: nh, s: ns, l: nl }), a: alpha };
}

function transformBackgroundColor(c, onDarkRule = false) {
  const { h, s, l } = rgbToHsl(c);
  const alpha = c.a;

  // Dark, saturated brand colours used as fills (buttons/avatars): lift a
  // little so they separate from the dark canvas and keep cream text legible.
  if (l <= 0.4) {
    if (s > 0.35 && l > 0.17 && l < 0.36) {
      return {
        ...hslToRgb({ h, s: clamp(s, 0.3, 0.7), l: Math.min(0.45, l + 0.13) }),
        a: alpha,
      };
    }
    return c;
  }

  // Light fills.
  if (l >= 0.68) {
    // Very translucent light overlays: keep them as gentle light glows.
    if (alpha < 0.3 && s < 0.25) {
      return { ...DARK_CREAM, a: onDarkRule ? alpha : alpha * 0.55 };
    }
    if (alpha < 0.3) {
      // Translucent coloured wash (e.g. pink/lavender orbs, chip tints).
      return onDarkRule
        ? { ...DARK_PINK, a: alpha * 0.75 }
        : { ...hslToRgb({ h, s: clamp(s, 0.25, 0.55), l: 0.72 }), a: alpha * 0.32 };
    }
    const surface = darkSurfaceFor(c);
    // Glassy light surfaces stay slightly translucent.
    if (alpha < 1) {
      surface.a = clamp(alpha, 0.72, 0.96);
    }
    return surface;
  }

  // Mid-tone neutrals (e.g. disabled greys): lean dark.
  if (s < 0.2) {
    return { ...hslToRgb({ h: 322, s: 0.12, l: 0.32 }), a: alpha };
  }
  return c;
}

function transformBorderColor(c, onDarkRule = false) {
  const { h, s, l } = rgbToHsl(c);
  const alpha = c.a;

  if (l < 0.62) {
    // Dark borders on light surfaces become light cream hairlines.
    if (s < 0.28) {
      const na = clamp(alpha * 1.35 + 0.02, 0.09, 0.55);
      return { ...DARK_CREAM, a: na };
    }
    // Coloured borders (berry / status) → soft translucent brand pink.
    const target = hslToRgb({ h, s: clamp(s, 0.25, 0.55), l: 0.76 });
    return { ...target, a: clamp(alpha * 1.2, 0.18, 0.6) };
  }

  // Light borders.
  if (s < 0.2) {
    return { ...DARK_CREAM, a: clamp(alpha * 0.14, 0.09, 0.2) };
  }
  if (onDarkRule) {
    return { ...DARK_CREAM, a: clamp(alpha * 0.6, 0.18, 0.5) };
  }
  const target = hslToRgb({ h, s: clamp(s, 0.2, 0.5), l: 0.74 });
  return { ...target, a: clamp(alpha * 0.28, 0.14, 0.38) };
}

function transformShadowColor(c) {
  const { l } = rgbToHsl(c);
  if (l > 0.6) {
    // Inset highlights / light glows become subtle cream edges.
    return { ...DARK_CREAM, a: clamp(c.a * 0.14, 0.04, 0.14) };
  }
  // Dark drop shadows get deeper for the dark canvas.
  return { r: 8, g: 3, b: 7, a: clamp(c.a * 1.15 + 0.06, 0.18, 0.65) };
}

// Raw palette variables from variables.css. Many feature stylesheets use these
// directly (e.g. `color: var(--plum-900)`), so they need the same
// property-aware remapping as literal colours.
const RAW_PALETTE = {
  "plum-950": "#25111e",
  "plum-900": "#281421",
  "plum-850": "#291725",
  "plum-800": "#291d27",
  "plum-750": "#331d2e",
  "plum-700": "#43142c",
  "berry-700": "#7c0e44",
  "berry-500": "#d86596",
  "pink-300": "#ffc0de",
  "pink-200": "#ffced8",
  "pink-150": "#ffccd9",
  "pink-100": "#f3dfe9",
  "pink-75": "#f2e4ec",
  "pink-50": "#f7e5e8",
  "pink-25": "#f6e5ea",
  "rose-400": "#d49a9a",
  "lavender-400": "#c9b5e0",
  "lavender-100": "#eee7f2",
  "lavender-75": "#e6dfe6",
  "blush-200": "#e2cfd9",
  "blush-150": "#e8d4de",
  "cream-100": "#fff4de",
  "cream-75": "#fffad3",
  "cream-50": "#fbf7ef",
  "cream-200": "#f4f0e2",
  "sand-100": "#f0e8e0",
  "sand-200": "#ded4d2",
  "sand-300": "#d9cfd0",
  "mauve-gray-600": "#655a61",
  white: "#ffffff",
  black: "#000000",
};

// Feature-level custom properties (accent/tint tokens scoped to a workspace
// or component). Resolving them here lets the same property-aware transform
// handle both text and background uses of e.g. `--sh-cream`.
const FEATURE_PALETTE = {
  "landing-plum": "#482039",
  "landing-berry": "#783b59",
  "landing-rose": "#d98aae",
  "landing-pink": "#f4b7d2",
  "landing-lavender": "#b9a5e8",
  "landing-cream": "#fff4de",
  "landing-experience-bg": "#f8e8e9",
  "landing-footer-bg": "#1d0c17",
  "landing-body-muted": "#765e6b",
  "landing-caption-muted": "#806775",
  "landing-border-light": "rgba(72, 32, 57, 0.18)",
  "landing-border-medium": "rgba(72, 32, 57, 0.2)",
  "landing-border-on-dark": "rgba(255, 244, 222, 0.35)",
  "org-maroon": "#7c0e44",
  "org-maroon-soft": "#a83b6b",
  "org-maroon-deep": "#5c1c41",
  "org-plum": "#43142c",
  "org-plum-dark": "#25111e",
  "org-pink": "#ffc0de",
  "org-pink-soft": "#f3dfe9",
  "org-blush": "#f9eaf1",
  "org-lavender": "#eee7f2",
  "org-lavender-strong": "#c9b5e0",
  "org-cream": "#fbf7ef",
  "org-cream-deep": "#fff4de",
  "org-surface": "#faf7f5",
  "org-surface-warm": "#fdf9f5",
  "org-card": "#ffffff",
  "org-ink": "#281421",
  "org-ink-soft": "#55414c",
  "org-muted": "#6b5a63",
  "org-border": "rgba(72, 32, 57, 0.1)",
  "org-border-strong": "rgba(72, 32, 57, 0.18)",
  "org-success": "#2f7a5a",
  "org-success-bg": "#e3f1ea",
  "org-success-strong": "#1e6a4a",
  "org-lavender-text": "#5b4a9e",
  "org-lavender-text-strong": "#4d3d8c",
  "org-warning": "#b7791f",
  "org-warning-bg": "#fff4de",
  "org-warning-strong": "#8a5a10",
  "org-danger": "#b3261e",
  "org-danger-bg": "#f9dedc",
  "ks-deep-plum": "#25111e",
  "ks-plum": "#482039",
  "ks-berry": "#783b59",
  "ks-rose": "#d98aae",
  "ks-pink": "#f4b7d2",
  "ks-lavender": "#b9a5e8",
  "ks-cream": "#fff4de",
  "ks-ivory": "#fbf7ef",
  "ks-paper": "#fffaf2",
  "ks-ink": "#25111e",
  "ks-muted": "#6c4d5e",
  "line-deep-plum": "#25111e",
  "line-burgundy": "#5a1230",
  "line-plum": "#482039",
  "line-berry": "#783b59",
  "line-rose": "#d98aae",
  "line-pink": "#f4b7d2",
  "line-peach": "#ffc9a8",
  "line-coral": "#ff7f6b",
  "line-lavender": "#b9a5e8",
  "line-purple": "#8e6fd8",
  "line-cream": "#fff4de",
  "line-mint": "#6fd1b0",
  "line-ink": "#25111e",
  "line-muted": "#684c5c",
  "sh-burgundy": "#351226",
  "sh-wine": "#501333",
  "sh-raspberry": "#d75b91",
  "sh-pink": "#f5b8d1",
  "sh-lavender": "#dcd0eb",
  "sh-lilac": "#eee8f4",
  "sh-peach": "#f8d2c8",
  "sh-cream": "#fbf8ef",
  "sh-ink": "#2b1020",
  "sh-muted": "#6e5764",
  "sp-ink": "#2b1524",
  "sp-muted": "#76636f",
  "sp-cream": "#fbf7ef",
  "sp-line": "rgba(67, 20, 44, 0.1)",
  "sp-sun": "#f6cf72",
  "sp-sun-soft": "#fff2cc",
  "sp-mint": "#bfe3d0",
  "sp-mint-soft": "#e8f6ee",
  "sp-sky": "#cfe0ff",
  "sp-sky-soft": "#edf3ff",
  "sp-peach": "#f7d8bf",
  "sp-peach-soft": "#fcefe3",
  "sp-lilac": "#d9c8ee",
  "sp-lilac-soft": "#f2ebfa",
  "sp-pink-soft": "#fbe6ef",
  "admin-canvas": "#ffffff",
  "admin-border-subtle": "rgba(67, 20, 44, 0.09)",
  "admin-border-brand": "rgba(124, 14, 68, 0.16)",
  "admin-border-glass": "rgba(255, 255, 255, 0.78)",
  "admin-surface-glass": "rgba(255, 255, 255, 0.84)",
  "ws-bg": "#fbf8f3",
  "ws-surface": "#ffffff",
  "ws-surface-soft": "#fdfaf5",
  "ws-line": "rgba(67, 20, 44, 0.09)",
  "ws-line-strong": "rgba(67, 20, 44, 0.16)",
  "ws-ink": "#25111e",
  "ws-muted": "#655a61",
  "danger": "#b3261e",
  "danger-bg": "#f9dedc",
};

Object.assign(RAW_PALETTE, FEATURE_PALETTE);

function transformValue(value, prop, onDarkRule) {
  const lowerProp = prop.toLowerCase();
  let mode = null;
  if (
    lowerProp === "color" ||
    lowerProp === "fill" ||
    lowerProp === "stroke" ||
    lowerProp === "-webkit-text-fill-color" ||
    lowerProp === "caret-color"
  ) {
    mode = "text";
  } else if (
    lowerProp === "background" ||
    lowerProp === "background-color" ||
    lowerProp === "background-image"
  ) {
    mode = "bg";
  } else if (
    lowerProp.startsWith("border") ||
    lowerProp.startsWith("outline") ||
    lowerProp === "column-rule" ||
    lowerProp === "column-rule-color" ||
    lowerProp === "text-decoration-color"
  ) {
    mode = "border";
  } else if (lowerProp === "box-shadow" || lowerProp === "text-shadow") {
    mode = "shadow";
  } else {
    return value;
  }

  // Resolve raw palette var(...) references to dark colours; keep semantic
  // tokens (handled in dark.css) and other vars untouched.
  const savedVars = [];
  value = value.replace(/var\(([^()]*)\)/g, (match, inner) => {
    const name = inner.split(",")[0].trim().replace(/^--/, "");
    const raw = RAW_PALETTE[name];
    if (raw) {
      const parsed = parseColor(raw);
      if (parsed) {
        return formatColor(mapParsed(parsed, mode, onDarkRule));
      }
    }
    savedVars.push(match);
    return `__VAR_${savedVars.length - 1}__`;
  });

  const replaced = value.replace(COLOR_RE, (token) => {
    if (token === "white" || token === "black") {
      // Only replace if it is a standalone colour keyword.
      const parsed = parseColor(token);
      const transformed = mapParsed(parsed, mode, onDarkRule);
      return formatColor(transformed);
    }
    const parsed = parseColor(token);
    if (!parsed || Number.isNaN(parsed.r)) return token;
    // Ignore fully transparent colours.
    if (parsed.a === 0) return token;
    const transformed = mapParsed(parsed, mode, onDarkRule);
    return formatColor(transformed);
  });
  return replaced.replace(/__VAR_(\d+)__/g, (_, i) => savedVars[Number(i)]);
}

function mapParsed(c, mode, onDarkRule) {
  switch (mode) {
    case "text":
      return transformText(c);
    case "bg":
      return transformBackgroundColor(c, onDarkRule);
    case "border":
      return transformBorderColor(c, onDarkRule);
    case "shadow":
      return transformShadowColor(c);
    default:
      return c;
  }
}

/* ------------------------------------------------------------------ */
/* Rule detection helpers                                              */
/* ------------------------------------------------------------------ */

function declarationsOf(rule) {
  const result = {};
  rule.walkDecls((decl) => {
    result[decl.prop.toLowerCase()] = decl.value;
  });
  return result;
}

function isDarkRule(decls) {
  const hasLightText = Object.entries(decls).some(([prop, value]) => {
    if (prop !== "color") return false;
    return [...value.matchAll(COLOR_RE)].some((m) => {
      const c = parseColor(m[0]);
      if (!c) return false;
      const { l } = rgbToHsl(c);
      return l > 0.72 && c.a > 0.55;
    });
  });
  if (!hasLightText) return false;
  const hasDarkBg = Object.entries(decls).some(([prop, value]) => {
    if (!/^background/.test(prop)) return false;
    return [...value.matchAll(COLOR_RE)].some((m) => {
      const c = parseColor(m[0]);
      if (!c) return false;
      const { l } = rgbToHsl(c);
      return l < 0.36 && c.a > 0.35;
    });
  });
  return hasDarkBg;
}

const SKIP_PROPS = new Set([
  "mask-image",
  "-webkit-mask-image",
  "mask",
  "-webkit-mask",
  "filter",
  "backdrop-filter",
  "-webkit-backdrop-filter",
  "content",
  "color-scheme",
  "border-image",
  "border-image-source",
  "accent-color",
]);

function prefixSelector(selector) {
  const parts = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < selector.length; index++) {
    if (selector[index] === "(") depth++;
    else if (selector[index] === ")") depth--;
    else if (selector[index] === "," && depth === 0) {
      parts.push(selector.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts
    .map((part) => {
      const s = part.trim();
      if (!s) return s;
      if (s === "html" || s === ":root") return 'html[data-theme="dark"]';
      if (s.startsWith("html")) {
        return s.replace(/^html/, 'html[data-theme="dark"]');
      }
      if (s.startsWith(":root")) {
        return s.replace(/^:root/, 'html[data-theme="dark"]');
      }
      return `html[data-theme="dark"] ${s}`;
    })
    .join(",\n");
}

/* ------------------------------------------------------------------ */
/* Main walk                                                           */
/* ------------------------------------------------------------------ */

const files = walkCss(srcDir).sort();

function processContainer(container, overrides) {
  container.each((node) => {
    if (node.type === "atrule") {
      const name = node.name.toLowerCase();
      if (name === "media" || name === "supports" || name === "layer" || name === "container") {
        processContainer(node, overrides);
      }
      // keyframes / font-face / property are skipped.
      return;
    }
    if (node.type !== "rule") return;

    const selector = node.selector;
    if (selector.includes(":root") && /^\s*:root\s*$/.test(selector)) return; // handled manually
    if (selector.includes("::selection")) return;

    const decls = declarationsOf(node);
    const gradientText = /text/.test(decls["-webkit-background-clip"] || decls["background-clip"] || "");
    const onDark = isDarkRule(decls);

    const changes = [];
    node.walkDecls((decl) => {
      const prop = decl.prop;
      const lower = prop.toLowerCase();
      if (lower.startsWith("--")) return; // feature tokens curated manually
      if (SKIP_PROPS.has(lower)) return;
      if (lower.startsWith("transition") || lower.startsWith("animation")) return;
      if (lower === "background" || lower === "background-image") {
        if (gradientText) return;
      }
      let next = transformValue(decl.value, lower, onDark);
      if (next !== decl.value) {
        changes.push({ prop, value: next, important: decl.important });
      }
    });

    if (changes.length > 0) {
      overrides.push({ selector, changes });
    }
  });
}

const root = postcss.root();
const overrideNodes = [];

for (const file of files) {
  const rel = path.relative(srcDir, file).split(path.sep).join("/");
  if (SKIP_FILES.has(rel)) continue;
  const css = fs.readFileSync(file, "utf8");
  let parsed;
  try {
    parsed = postcss.parse(css, { from: file });
  } catch (err) {
    console.error(`Failed to parse ${rel}:`, err.message);
    continue;
  }

  // Collect top-level and nested rules into a flat generation that preserves
  // @media/@supports wrappers.
  const walkContainer = (container, wrapper) => {
    container.each((node) => {
      if (node.type === "atrule") {
        const name = node.name.toLowerCase();
        if (name === "media" || name === "supports" || name === "layer" || name === "container") {
          const wrapped = postcss.atRule({ name: node.name, params: node.params });
          walkContainer(node, wrapped);
          if (wrapped.nodes && wrapped.nodes.length > 0) {
            if (wrapper) wrapper.append(wrapped);
            else overrideNodes.push(wrapped);
          }
        }
        return;
      }
      if (node.type !== "rule") return;
      const selector = node.selector;
      if (/^\s*:root\s*$/.test(selector)) return;
      if (selector.includes("::selection")) return;

      const decls = declarationsOf(node);
      const gradientText = /text/.test(
        decls["-webkit-background-clip"] || decls["background-clip"] || "",
      );
      const onDark = isDarkRule(decls);

      const rule = postcss.rule({
        selector: prefixSelector(selector),
      });
      node.walkDecls((decl) => {
        const prop = decl.prop;
        const lower = prop.toLowerCase();
        if (lower.startsWith("--")) return;
        if (SKIP_PROPS.has(lower)) return;
        if (lower.startsWith("transition") || lower.startsWith("animation")) return;
        if (
          (lower === "background" || lower === "background-image") &&
          gradientText
        ) {
          return;
        }
        const next = transformValue(decl.value, lower, onDark);
        if (next !== decl.value) {
          rule.append({
            prop,
            value: next,
            important: decl.important,
          });
        }
      });
      if (rule.nodes && rule.nodes.length > 0) {
        if (wrapper) wrapper.append(rule);
        else overrideNodes.push(rule);
      }
    });
  };

  for (const node of parsed.nodes) {
    const temp = postcss.root();
    temp.append(node.clone());
    walkContainer(temp, null);
  }
}

let declarationCount = 0;
let ruleCount = 0;
for (const node of overrideNodes) {
  const count = (n) => {
    if (n.type === "decl") declarationCount++;
    if (n.type === "rule") ruleCount++;
    if (n.nodes) n.nodes.forEach(count);
  };
  count(node);
}

const header = `/* ==========================================================================
   AUTO-GENERATED dark theme overrides — do not edit by hand.
   Generated by scripts/generate-dark-css.mjs from the feature stylesheets.
   Curated tokens & feature overrides live in dark.css.
   ========================================================================== */

`;
const output = header + overrideNodes.map((n) => n.toString()).join("\n\n") + "\n";
fs.writeFileSync(outFile, output);
console.log(
  `Wrote ${path.relative(process.cwd(), outFile)} — ${ruleCount} rules, ${declarationCount} declarations (${(output.length / 1024).toFixed(1)} KB)`,
);
