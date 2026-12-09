#!/usr/bin/env node
// Colour audit for the token system in design/tokens.css. No dependencies. Run from the repo root:
//
//   node tools/colour-audit.mjs                 # contrast + distinct + neutrals
//   node tools/colour-audit.mjs contrast        # one section; add --quiet for failures only
//   node tools/colour-audit.mjs legacy          # the measured defects of the stock OMV palette
//   node tools/colour-audit.mjs measure '#fff' '#5dacdf'     # one ad-hoc pair (fg, bg)
//   node tools/colour-audit.mjs measure '#8a4613' '#f78f00' 0.14 '#ffffff'   # fg on a wash over a base
//   node tools/colour-audit.mjs oklch 0.55 0.12 240          # OKLCH -> hex (for building ramps)
//
// `contrast` exits 1 when a REQUIRED pair fails, so it can gate CI. The PAIRS list below is the
// contract: a token family added to tokens.css gets its pairs added here in the same change.
// Every number quoted in docs/design/style-guide.md comes from this script.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CSS = path.join(ROOT, "design/tokens.css");
const args = process.argv.slice(2);
const QUIET = args.includes("--quiet");
const positional = args.filter((a) => !a.startsWith("--"));
const section = positional[0];

// ---------- colour maths -------------------------------------------------------------------------
function parseHex(v) {
  const m = String(v).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const toHex = (rgb) =>
  "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("");
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const toLin = (rgb) => rgb.map(lin);
const fromLin = (l) => l.map((x) => unlin(Math.min(1, Math.max(0, x))));

// WCAG 2.x relative luminance and contrast ratio.
const lum = (rgb) => {
  const [r, g, b] = toLin(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// APCA 0.0.98G-4g (the W3 reference constants). Returns Lc, signed: positive = dark text on light.
function apca(text, bg) {
  const y = ([r, g, b]) => {
    let Y = 0.2126729 * (r / 255) ** 2.4 + 0.7151522 * (g / 255) ** 2.4 + 0.072175 * (b / 255) ** 2.4;
    if (Y < 0.022) Y += (0.022 - Y) ** 1.414;
    return Y;
  };
  const t = y(text);
  const b = y(bg);
  if (Math.abs(b - t) < 0.0005) return 0;
  if (b > t) {
    const s = (b ** 0.56 - t ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (b ** 0.65 - t ** 0.62) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}

// OKLab / OKLCH (Ottosson).
function oklab(rgb) {
  const [r, g, b] = toLin(rgb);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function oklch(rgb) {
  const [L, a, b] = oklab(rgb);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}
function oklchToRgb(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linRgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const inGamut = linRgb.every((x) => x >= -0.0005 && x <= 1.0005);
  return { rgb: fromLin(linRgb), inGamut };
}
// OKLab distance x100, so "2" is about one just-noticeable difference.
const dE = (a, b) => {
  const [x, y] = [oklab(a), oklab(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

// Colour-vision deficiency simulation: Machado, Oliveira & Fernandes (2009), severity 1.0,
// applied in linear RGB: deuteranopia, protanopia and tritanopia.
const CVD = {
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};
const simulate = (rgb, kind) => {
  const l = toLin(rgb);
  return fromLin(CVD[kind].map((row) => row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
};
const over = (fg, alpha, bg) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));

// ---------- token loading ------------------------------------------------------------------------
// Everything outside a `.dark { }` block is the light theme; the dark theme is light overridden by
// the `.dark` block. A value resolves to { rgb, a } within the theme being read: hex, `var(--x)`,
// `transparent`, `rgb(r g b / a)` and `color-mix(in srgb, <colour> N%, <colour> M%)` (premultiplied,
// as the browser mixes, so `color-mix(in srgb, X 14%, transparent)` is X at 0.14 alpha). Anything
// else (a shadow list, a gradient, a length) resolves to nothing.
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === "," && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}
function parseColour(value, lookup) {
  const v = value.trim();
  let m;
  if ((m = v.match(/^var\(--([\w-]+)\)$/))) return lookup(m[1]);
  if (v === "transparent") return { rgb: [0, 0, 0], a: 0 };
  const hex = parseHex(v);
  if (hex) return { rgb: hex, a: 1 };
  if ((m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[/,]\s*([\d.]+)(%?))?\s*\)$/))) {
    const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
    return { rgb: [m[1], m[2], m[3]].map(Number), a };
  }
  if ((m = v.match(/^color-mix\(\s*in\s+srgb\s*,([\s\S]*)\)$/))) {
    const args = splitTop(m[1]);
    if (args.length !== 2) return null;
    const parsed = args.map((arg) => {
      const am = arg.match(/^(.+?)(?:\s+([\d.]+)%)?$/);
      return am && { colour: parseColour(am[1], lookup), pct: am[2] === undefined ? null : Number(am[2]) / 100 };
    });
    if (parsed.some((p) => !p || !p.colour)) return null;
    let [p, q] = parsed.map((x) => x.pct);
    if (p === null && q === null) [p, q] = [0.5, 0.5];
    else if (p === null) p = 1 - q;
    else if (q === null) q = 1 - p;
    const sum = p + q;
    if (sum <= 0) return null;
    const [A, B] = parsed.map((x) => x.colour);
    const [wa, wb] = [(p / sum) * A.a, (q / sum) * B.a];
    const a = wa + wb;
    const rgb = a === 0 ? [0, 0, 0] : A.rgb.map((c, i) => (c * wa + B.rgb[i] * wb) / a);
    return { rgb, a: a * Math.min(1, sum) };
  }
  return null;
}
function loadTokens() {
  const css = fs.readFileSync(CSS, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const light = {};
  const darkOverrides = {};
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = blockRe.exec(css))) {
    const target = /\.dark\b/.test(m[1]) ? darkOverrides : light;
    for (const d of m[2].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) target[d[1]] = d[2].replace(/\s+/g, " ").trim();
  }
  const resolve = (map) => {
    const get = (name, depth = 0) => {
      const v = map[name];
      if (v === undefined || depth > 8) return null;
      return parseColour(v, (ref) => get(ref, depth + 1));
    };
    return get;
  };
  return {
    light: resolve(light),
    dark: resolve({ ...light, ...darkOverrides }),
    names: Object.keys(light),
  };
}

// ---------- the contract -------------------------------------------------------------------------
// [foreground token, ground, bar, note]. Bars: "text" 4.5:1, "ui" 3:1 (large text, icons, control
// outlines, marks that carry meaning alone), "deco" = reported, never failed. A ground is:
//   - a token name, which must be opaque;
//   - on(base, ...layers): translucent tokens (a wash, the selected tint)
//     composited bottom-up over a known opaque ground, as the browser paints them;
//   - gradient(name, ...stops): a gradient, checked at every stop; the worst stop decides. Each stop
//     is itself a token or an on(). A two-colour gradient's contrast with one ink changes
//     monotonically along it when every channel moves the same way, as all of these do, so the end
//     stops are its darkest and lightest points.
// A translucent foreground is composited over the ground it is measured on.
const on = (base, ...layers) => ({ base, layers });
const gradient = (name, ...stops) => ({ name, stops });
const GROUNDS = ["theme-page", "theme-surface", "theme-muted", "theme-muted-strong"];
const onGrounds = (fg, bar, note, grounds = GROUNDS) => grounds.map((g) => [fg, g, bar, note]);
const STATUS = ["ok", "warning", "critical", "unknown"];
// The drive-bay chassis. The library paints it flat in the top stop; the bottom stop stays audited
// while the lab's drawings still use the pair.
const CHASSIS = gradient("chassis", "theme-art-chassis-top", "theme-art-chassis-bottom");
const DRAWING_GROUNDS = ["theme-surface", "theme-muted", "theme-art-surface"];

const PAIRS = [
  // Text tiers, on every ground.
  ...onGrounds("theme-foreground", "text", "body text"),
  ...onGrounds("theme-muted-foreground", "text", "secondary text"),
  ...onGrounds("theme-tertiary-foreground", "text", "captions and metadata"),
  ...onGrounds("theme-subtle-foreground", "deco", "placeholder / disabled (exempt, 1.4.3)"),
  // Structure.
  ...onGrounds("theme-border", "deco", "divider (decorative)"),
  ...onGrounds("theme-border-control", "ui", "control outline (1.4.11)"),
  // Popovers (owner, 2026-12-07): what floats without a scrim stands a step above the page, edged
  // in popover-border; a highlighted item in it is popover-hover, ringed in the focus ring. A
  // caption on a highlighted item steps up to muted-foreground, so tertiary there is reported only.
  ...onGrounds("theme-foreground", "text", "body text on a popover", ["theme-popover", "theme-popover-hover"]),
  ...onGrounds("theme-muted-foreground", "text", "secondary text on a popover", ["theme-popover", "theme-popover-hover"]),
  ["theme-tertiary-foreground", "theme-popover", "text", "captions on a popover"],
  ["theme-tertiary-foreground", "theme-popover-hover", "deco", "captions on a highlighted item (not used: they step up to muted-foreground)"],
  ["theme-subtle-foreground", "theme-popover", "deco", "placeholder / disabled item on a popover (exempt, 1.4.3)"],
  ["theme-link", "theme-popover", "text", "a link in an explanation"],
  ...onGrounds("theme-focus-ring", "ui", "the ring of a highlighted item", ["theme-popover", "theme-popover-hover"]),
  ["theme-border-control", "theme-popover", "ui", "a control's edge in a popover"],
  ["theme-selected-label", on("theme-popover", "theme-selected"), "text", "the palette's highlighted item, label"],
  ["theme-foreground", on("theme-popover", "theme-selected"), "text", "the palette's highlighted item"],
  ["theme-muted-foreground", on("theme-popover", "theme-selected"), "text", "the palette's highlighted item, its hint"],
  ...["theme-page", "theme-surface", "theme-popover"].map((g) => ["theme-popover-border", g, "deco", "the popover's edge (decorative: the shadow and the ground step carry it)"]),
  ...["theme-page", "theme-surface"].map((g) => ["theme-popover", g, "deco", "the popover ground against what it floats over"]),
  // A row that opens something, pressed on the page ground (foundation 7.2, "Row hover"). Held only
  // while the pointer is down; a caption there is reported only.
  ...onGrounds("theme-foreground", "text", "a hovered row's title on a card", ["theme-row-hover"]),
  ...onGrounds("theme-muted-foreground", "text", "a hovered row's line on a card", ["theme-row-hover"]),
  ["theme-tertiary-foreground", "theme-row-hover", "deco", "a caption on a hovered row"],
  ...onGrounds("theme-foreground", "text", "a pressed row's title", ["theme-row-pressed"]),
  ...onGrounds("theme-muted-foreground", "text", "a pressed row's line", ["theme-row-pressed"]),
  ["theme-tertiary-foreground", "theme-row-pressed", "deco", "a caption on a pressed row (held only while pressed)"],
  // Action: Cobalt, the accent, "do this". Its fill alone is reported: the primary button clears
  // 3:1 against the ground by its edge, `action-stroke`, which is the fill itself in light.
  ["theme-action-foreground", "theme-action", "text", "words on the primary button"],
  ["theme-action-foreground", "theme-action-hover", "text", "words on the primary button, hovered"],
  ["theme-action-foreground", on("theme-action", "theme-art-plane"), "ui", "an icon's outline over its plane on the primary button"],
  ["theme-action-foreground", on("theme-action-hover", "theme-art-plane"), "ui", "an icon's outline over its plane on the primary button, hovered"],
  ...onGrounds("theme-action", "deco", "the primary fill alone (edged by action-stroke)"),
  ...onGrounds("theme-action-stroke", "ui", "the primary and outlined next step's edge"),
  ...onGrounds("theme-action-label", "text", "accent words: the outlined next step"),
  // The outlined next step, hovered: its words and edge on the accent wash.
  ...["theme-surface", "theme-muted", "theme-page"].map((g) => ["theme-action-label", on(g, "theme-action-wash"), "text", "accent words on the accent wash"]),
  ["theme-foreground", on("theme-surface", "theme-action-wash"), "text", "body text on the accent wash"],
  ["theme-action-stroke", on("theme-surface", "theme-action-wash"), "ui", "the outlined next step's edge on its wash"],
  // Where the accent meets a state: the next step on the pending wash (the job runner).
  ["theme-action-label", on("theme-surface", "theme-pending-wash"), "text", "accent words on the pending wash"],
  ["theme-action-stroke", on("theme-surface", "theme-pending-wash"), "ui", "the primary's edge on the pending wash"],
  // The first-steps progress (A4): the accent arc on the empty part. The stroke does not clear 3:1 on
  // the empty part in dark, so the arc takes the label step, which does in both themes.
  ["theme-action-label", "theme-usage-empty", "ui", "the first-steps progress arc on the empty part"],
  ["theme-action-stroke", "theme-usage-empty", "deco", "the accent stroke on the empty part (not used: under 3:1 in dark)"],
  // Interaction: Sky, "you can interact with this": links, selection, checked controls, focus.
  ...onGrounds("theme-link", "text", "a link"),
  ["theme-link", on("theme-surface", "theme-pending-wash"), "text", "a link on the pending wash"],
  ...onGrounds("theme-focus-ring", "ui", "focus ring (2.4.11 / 1.4.11)"),
  ...onGrounds("theme-selected-mark", "ui", "a checked control, the current tab's underline"),
  ["theme-selected-mark-foreground", "theme-selected-mark", "ui", "the check, the dot, the thumb on the mark"],
  ...onGrounds("theme-selected-label", "text", "the chosen segment's words on its raised surface"),
  // The selected tint, and selected text.
  ["theme-selected-label", on("theme-surface", "theme-selected"), "text", "label on a selected row"],
  ["theme-foreground", on("theme-surface", "theme-selected"), "text", "body text on a selected row"],
  ["theme-muted-foreground", on("theme-surface", "theme-selected"), "text", "secondary text on a selected row"],
  ["theme-selected-label", on("theme-page", "theme-selected"), "text", "current side-navigation item"],
  ["theme-foreground", on("theme-page", "theme-selected"), "text", "current side-navigation item, ink"],
  ["theme-foreground", "theme-selection", "text", "selected text"],
  // The System map's row in focus (owner, 2026-12-07): the row's selected tint, a plate of it again
  // on each thing that opens something, and the target's fill of it once more. Captions there take
  // the secondary ink, so the tertiary tier is not used on them.
  ...[
    ["plate", on("theme-page", "theme-selected", "theme-selected")],
    ["target", on("theme-page", "theme-selected", "theme-selected", "theme-selected")],
  ].flatMap(([part, ground]) => [
    ["theme-selected-label", ground, "text", `the map's ${part}, the thing's name`],
    ["theme-foreground", ground, "text", `the map's ${part}, its words and chevron`],
    ["theme-muted-foreground", ground, "text", `the map's ${part}, its captions`],
    ["theme-link", ground, "text", `the map's ${part}, "N more"`],
  ]),
  // Brand: the mark and the health ring; and the live trace with its area fill.
  ...onGrounds("theme-brand", "ui", "the mark and the health ring"),
  ["theme-brand", on("theme-page", "theme-selected"), "ui", "the mark on its plate (the top bar)"],
  ["theme-brand", on("theme-surface", "theme-selected"), "ui", "the mark on its plate, on a surface"],
  ...onGrounds("theme-trace", "ui", "the live trace", GROUNDS.slice(1)),
  ["theme-trace", on("theme-surface", "theme-trace-area"), "ui", "the trace over the top of its own area fill"],
  ["theme-trace", on("theme-muted", "theme-trace-area"), "ui", "the trace over its area fill, in an inset"],
  // Pending configuration changes: the yellow.
  ["theme-pending-foreground", "theme-pending", "text", "words on the pending band"],
  ...onGrounds("theme-pending-label", "text", "'pending' as a word on a ground"),
  ...onGrounds("theme-pending-stroke", "ui", "pending dot ring / icon"),
  ["theme-pending-label", on("theme-surface", "theme-pending-wash"), "text", "label on the pending wash"],
  ["theme-pending-label", on("theme-page", "theme-pending-wash"), "text", "label on the pending wash (page)"],
  // The top bar's pill: gold, edged in the stroke so it clears 3:1 where the gold alone does not (the
  // light page); its words are the band's pair. The band's buttons are outlined in the ink, and stay
  // outlined (dashed, never faded) while unavailable; Apply is the inverse pair.
  ["theme-pending-foreground", "theme-pending", "ui", "a band button's outline, also unavailable"],
  ["theme-pending", "theme-pending-foreground", "text", "Apply on the band: gold words on the navy"],
  // The flight's mark: a gold disc ringed in navy. One of the two always carries it (the disc in dark,
  // the ring in light); both reported.
  ["theme-pending", "theme-page", "deco", "the flight's gold disc on the page"],
  ["theme-pending-foreground", "theme-page", "deco", "the flight's navy ring on the page"],
  // A panel waiting on a pending decision (the job runner): its words on the pending wash.
  ...GROUNDS.map((g) => ["theme-foreground", on(g, "theme-pending-wash"), "text", "body text on the pending wash"]),
  ...GROUNDS.map((g) => ["theme-muted-foreground", on(g, "theme-pending-wash"), "text", "secondary text on the pending wash"]),
  ...GROUNDS.map((g) => ["theme-pending-stroke", on(g, "theme-pending-wash"), "ui", "pending mark on its wash"]),
  // Status: fills draw, labels are read, strokes outline, washes sit behind the one element in a
  // non-OK state.
  ...STATUS.flatMap((s) => [
    ...onGrounds(`theme-${s}-label`, "text", `${s} as a word`),
    ...onGrounds(`theme-${s}-stroke`, "ui", `${s} ring / icon (carries status with its word)`),
    ...onGrounds(`theme-${s}`, "deco", `${s} fill (always ringed by its stroke)`),
    ...GROUNDS.map((g) => [`theme-${s}-label`, on(g, `theme-${s}-wash`), "text", `${s} label on its wash`]),
    ...GROUNDS.map((g) => ["theme-foreground", on(g, `theme-${s}-wash`), "text", `body text on the ${s} wash`]),
    ...GROUNDS.map((g) => ["theme-muted-foreground", on(g, `theme-${s}-wash`), "text", `secondary text on the ${s} wash`]),
    [`theme-${s}-stroke`, on("theme-surface", `theme-${s}-wash`), "ui", `${s} mark on its wash`],
  ]),
  // The Save button's "Saved" settle: words on the OK fill, edged in the OK stroke.
  ["theme-ok-foreground", "theme-ok", "text", "'Saved' on the save button"],
  ...onGrounds("theme-ok-stroke", "ui", "the saved button's edge"),
  // Destructive action.
  ["theme-destructive-foreground", "theme-destructive", "text", "words on the destructive button"],
  ...onGrounds("theme-destructive", "ui", "destructive button edge"),
  // Charts.
  ...[1, 2, 3, 4].flatMap((n) => onGrounds(`theme-series-${n}`, "ui", "chart mark", GROUNDS.slice(0, 3))),
  // Areas: each area's ink on the grounds. Its icon stands on the page, a card, the current menu row
  // and a hovered one, with no tile (owner, 2026-12-07); the outline is read against its own fill
  // too, as the trace is against its area. The things in a page's picture (FlowPicture) stand the
  // same way: the one the reader acts on takes the ink, the others the secondary ink of a row's icon.
  ...["brand", "storage", "network", "users", "services", "system"].flatMap((a) => [
    ...onGrounds(`theme-area-${a}`, "text", `the ${a} area's ink`, GROUNDS.slice(0, 3)),
    [`theme-area-${a}`, "theme-muted-strong", "ui", `the ${a} menu icon on a hovered row`],
    [`theme-area-${a}`, on("theme-page", "theme-selected"), "ui", `the ${a} menu icon on the current row`],
    ...["theme-page", "theme-surface"].map((g) => [`theme-area-${a}`, on(g, `theme-area-${a}-fill`), "ui", `the ${a} icon's outline over its own fill`]),
    // A row's icon (RowIcon): the row's ink over the area's fill, on the page and a card.
    ...["theme-page", "theme-surface"].flatMap((g) => [
      ["theme-foreground", on(g, `theme-area-${a}-fill`), "ui", `a row icon's outline over the ${a} fill`],
      ["theme-muted-foreground", on(g, `theme-area-${a}-fill`), "ui", `a secondary row icon's (or a picture's other thing's) outline over the ${a} fill`],
    ]),
  ]),
  // Progress and amounts of a whole (owner, 2026-11-26): filled, never outlined. The amount is read
  // against the rest, so that pair carries the value (1.4.11); there is no edge round the track. Past
  // a threshold the amount takes the status stroke: the status fills are reported beside it, since
  // in one theme each falls under 3:1 on the empty part.
  ["theme-usage", "theme-usage-empty", "ui", "the amount against the rest: meter, waffle, progress, ring"],
  ["theme-warning-stroke", "theme-usage-empty", "ui", "the amount past a warning threshold, against the rest"],
  ["theme-critical-stroke", "theme-usage-empty", "ui", "the amount past a critical threshold, against the rest"],
  ["theme-warning", "theme-usage-empty", "deco", "the warning fill on the rest (not used: under 3:1 in light)"],
  ["theme-critical", "theme-usage-empty", "deco", "the critical fill on the rest (not used: under 3:1 in dark)"],
  ...onGrounds("theme-usage-empty", "deco", "the rest of a meter or waffle on its ground (the amount is read against the rest)"),
  // A bar of a bar chart (react-ui-components/charts) stands on the card or an inset, not a track.
  ...onGrounds("theme-usage", "ui", "a bar in a bar chart", GROUNDS.slice(1, 3)),
  // Drawings and maps.
  ...DRAWING_GROUNDS.map((g) => ["theme-art-line", g, "ui", "drawing outline"]),
  ...DRAWING_GROUNDS.map((g) => ["theme-art-path", g, "ui", "the traced lineage on a map"]),
  ...DRAWING_GROUNDS.map((g) => ["theme-art-faint", g, "deco", "secondary structure (decorative)"]),
  ["theme-art-line", CHASSIS, "ui", "a caddy's outline on the chassis"],
  ["theme-foreground", CHASSIS, "text", "a device name on the chassis"],
  ["theme-tertiary-foreground", CHASSIS, "text", "the chassis caption"],
  ...STATUS.map((s) => [`theme-${s}-stroke`, CHASSIS, "ui", `a ${s} caddy edge on the chassis`]),
  // The icon set (rethink 5.2): the outline in the ink it stands in, over its one plane.
  ...["theme-page", "theme-surface", "theme-muted", "theme-muted-strong"].flatMap((g) => [
    ["theme-foreground", on(g, "theme-art-plane"), "ui", "an icon's outline over its plane"],
    ["theme-muted-foreground", on(g, "theme-art-plane"), "ui", "a secondary icon's outline over its plane"],
  ]),
  // Task output.
  ["theme-terminal-foreground", "theme-terminal", "text", "task and log output"],
  ["theme-terminal-muted", "theme-terminal", "text", "timestamps in task output"],
];
const BAR = { text: 4.5, ui: 3 };

const DISTINCT = [
  ["theme-ok", "theme-warning"],
  ["theme-ok", "theme-critical"],
  ["theme-ok", "theme-unknown"],
  ["theme-warning", "theme-critical"],
  ["theme-warning", "theme-unknown"],
  ["theme-critical", "theme-unknown"],
  ["theme-pending", "theme-warning"],
  ["theme-pending", "theme-ok"],
  ["theme-pending", "theme-critical"],
  ["theme-brand", "theme-unknown"],
  // The accent against every state it may sit beside (it never carries one), the pending gold and
  // the destructive red; and against Sky, the interaction hue it must be told from.
  ...["ok", "warning", "critical", "unknown", "pending", "destructive"].map((s) => ["theme-action", `theme-${s}`]),
  ...["ok", "warning", "critical", "unknown", "pending"].map((s) => ["theme-action-label", `theme-${s}-label`]),
  ["theme-action", "theme-brand"],
  ["theme-action", "theme-selected-mark"],
  ["theme-action", "theme-trace"],
  ["theme-action-stroke", "theme-focus-ring"],
  ["theme-action-label", "theme-link"],
  // The nearest series on the wheel (violet, 292) shares the dashboard with the accent.
  ["theme-action", "theme-series-1"],
  ["theme-action-label", "theme-series-1"],
  ["theme-series-1", "theme-series-2"],
  ["theme-series-1", "theme-series-3"],
  ["theme-series-1", "theme-series-4"],
  ["theme-series-2", "theme-series-3"],
  ["theme-series-2", "theme-series-4"],
  ["theme-series-3", "theme-series-4"],
  // The live trace may share a chart with the series (the Performance page).
  ["theme-trace", "theme-series-1"],
  ["theme-trace", "theme-series-2"],
  ["theme-trace", "theme-series-3"],
  ["theme-trace", "theme-series-4"],
  // Pending against everything it may meet, and each series against the signal hue beside it on the
  // wheel (foundation 3.3).
  ["theme-pending", "theme-unknown"],
  ["theme-pending-label", "theme-warning-label"],
  ["theme-pending-stroke", "theme-warning-stroke"],
  ["theme-series-4", "theme-pending"],
  ["theme-series-4", "theme-ok"],
  ["theme-series-2", "theme-ok"],
  ["theme-series-3", "theme-critical"],
  // The rest of a meter against the amount and what may stand in for it, and against the Unknown
  // grey: a meter with no reading is a dashed ring or bar with the Unknown icon, never an empty one.
  ["theme-usage", "theme-usage-empty"],
  ["theme-warning-stroke", "theme-usage-empty"],
  ["theme-critical-stroke", "theme-usage-empty"],
  ["theme-action-label", "theme-usage-empty"],
  ["theme-unknown", "theme-usage-empty"],
  ["theme-unknown-stroke", "theme-usage-empty"],
];
const neutralSteps = (names) =>
  names
    .filter((n) => /^color-slate-\d+$/.test(n))
    .sort((a, b) => Number(a.split("-").pop()) - Number(b.split("-").pop()));

// ---------- sections -----------------------------------------------------------------------------
const f = (n, d = 2) => n.toFixed(d);
const pad = (s, n) => String(s).padEnd(n);
const short = (s) => s.replace(/theme-/g, "");
const groundName = (g) =>
  typeof g === "string" ? g : g.stops ? `${g.name} (${g.stops.length} stops)` : `${g.layers.join("+")}/${g.base}`;

// The opaque colours a ground paints, one per stop, or null when a token is missing or a
// translucent token is used without a ground under it.
function paint(ground, get) {
  if (typeof ground === "string") {
    const c = get(ground);
    return c && c.a === 1 ? [{ rgb: c.rgb, name: ground }] : null;
  }
  if (ground.stops) {
    const stops = ground.stops.map((s) => paint(s, get));
    return stops.some((s) => !s) ? null : stops.flat();
  }
  const base = get(ground.base);
  if (!base || base.a !== 1) return null;
  let rgb = base.rgb;
  for (const layer of ground.layers) {
    const c = get(layer);
    if (!c) return null;
    rgb = over(c.rgb, c.a, rgb);
  }
  return [{ rgb, name: groundName(ground) }];
}

function contrast(themes, pairs = PAIRS) {
  let fails = 0;
  let checked = 0;
  const advisory = [];
  for (const [themeName, get] of Object.entries(themes)) {
    if (!QUIET) console.log(`\n== contrast: ${themeName} ==\n${pad("foreground", 26)}${pad("ground", 44)}ratio    Lc  bar   result`);
    for (const [fgName, ground, bar, note] of pairs) {
      const fg = get(fgName);
      const stops = paint(ground, get);
      if (!fg || !stops) {
        console.log(`MISSING TOKEN  ${themeName}: ${fgName} on ${groundName(ground)}`);
        fails++;
        continue;
      }
      // The worst stop decides; a translucent foreground is composited over each stop first.
      const [worst] = stops
        .map((s) => {
          const ink = fg.a === 1 ? fg.rgb : over(fg.rgb, fg.a, s.rgb);
          return { r: ratio(ink, s.rgb), lc: apca(ink, s.rgb), stop: s.name };
        })
        .sort((x, y) => x.r - y.r);
      const { r, lc } = worst;
      const where = stops.length > 1 ? `  (worst at ${short(worst.stop)})` : "";
      const need = BAR[bar];
      const ok = need === undefined || r >= need;
      if (need !== undefined) checked++;
      if (!ok) fails++;
      // APCA advisory: body text under Lc 60 passes WCAG but reads thinner than its ratio says.
      if (ok && bar === "text" && Math.abs(lc) < 60) advisory.push(`${themeName}: ${short(fgName)} on ${short(groundName(ground))}  ${f(r)}:1  Lc ${f(lc, 0)}  (${note})${where}`);
      if (!QUIET || !ok)
        console.log(
          `${pad(short(fgName), 26)}${pad(short(groundName(ground)), 44)}${f(r).padStart(5)}  ${f(lc, 0).padStart(4)}  ${pad(bar, 5)} ${ok ? (need ? "pass" : "-") : "FAIL"}  ${note}${where}`,
        );
    }
  }
  console.log(`\ncontrast: ${checked} required pairs checked, ${fails} failed.`);
  if (advisory.length) {
    console.log(`APCA advisory (text pairs that pass 4.5:1 but sit under Lc 60; fine for labels and bold, review for body copy): ${advisory.length}`);
    if (!QUIET) advisory.forEach((a) => console.log("  " + a));
  }
  return fails;
}

function distinct(themes, list = DISTINCT) {
  for (const [themeName, get] of Object.entries(themes)) {
    console.log(`\n== distinct: ${themeName} ==  (OKLab dE x100; under ~10 a pair needs its word or icon to be told apart)`);
    console.log(`${pad("pair", 32)}normal  deutan  protan  tritan  grey dL`);
    for (const [a, b] of list) {
      const [cx, cy] = [get(a), get(b)];
      if (!cx || !cy || cx.a !== 1 || cy.a !== 1) {
        console.log(`MISSING TOKEN ${a} / ${b}`);
        continue;
      }
      const [x, y] = [cx.rgb, cy.rgb];
      const cols = [dE(x, y), ...["deutan", "protan", "tritan"].map((k) => dE(simulate(x, k), simulate(y, k)))];
      const dL = 100 * Math.abs(oklab(x)[0] - oklab(y)[0]);
      const weakest = Math.min(...cols);
      console.log(`${pad(short(a) + " / " + short(b), 32)}${cols.map((c) => f(c, 1).padStart(6)).join("  ")}  ${f(dL, 1).padStart(7)}${weakest < 10 ? "   <- relies on word/icon" : ""}`);
    }
  }
}

function neutrals(themes) {
  console.log(`\n== neutrals ==  (one hue, low chroma; a step > 15 degrees off the median hue reads as another colour)`);
  console.log(`${pad("step", 18)}hex       L      C      H    drift`);
  const rows = neutralSteps(themes.names)
    .map((n) => [n, themes.light(n)?.rgb])
    .filter(([, v]) => v);
  const hues = rows.map(([, v]) => oklch(v)[2]).sort((a, b) => a - b);
  const median = hues[Math.floor(hues.length / 2)];
  let bad = 0;
  for (const [n, v] of rows) {
    const [L, C, H] = oklch(v);
    const drift = Math.abs(H - median);
    if (drift > 15) bad++;
    console.log(`${pad(n, 18)}${toHex(v)}  ${f(L, 3)}  ${f(C, 3)}  ${f(H, 0).padStart(4)}  ${f(drift, 1).padStart(5)}${drift > 15 ? "  <- off-hue" : ""}`);
  }
  console.log(`neutrals: median hue ${f(median, 0)}, ${bad} step(s) off-hue.`);
}

// The stock OMV workbench palette (workbench/src/scss/defaults/_colors.scss), measured so the guide
// can quote real numbers for what it changes.
function legacy() {
  const c = { white: "#ffffff", bg50: "#eef0f2", corporate: "#5dacdf", darker: "#1b7bba", yellow: "#f8d400", coffee: "#4d2e25", green: "#4cd964", jungle: "#1a231a", red: "#ff3b30", orange: "#f78f00", neon: "#33ff33", charleston: "#282828" };
  const rows = [
    ["white", "corporate", "white text on the corporate-blue top bar and primary button"],
    ["corporate", "white", "corporate blue as link / text on white"],
    ["corporate", "bg50", "corporate blue as text on the app background"],
    ["darker", "white", "'corporate darker' as text on white"],
    ["darker", "bg50", "'corporate darker' as text on the app background"],
    ["green", "white", "status green as a word on white"],
    ["red", "white", "status red as a word on white"],
    ["white", "red", "white text on the red (error / warn) fill"],
    ["yellow", "white", "warning / accent yellow as a word on white"],
    ["orange", "white", "dark orange as a word on white"],
    ["white", "orange", "white text on the orange fill"],
    ["coffee", "yellow", "coffee ink on the yellow fill"],
    ["jungle", "green", "jungle ink on the green fill"],
    ["neon", "charleston", "terminal neon green on charleston"],
  ];
  console.log(`\n== legacy OMV palette ==\n${pad("pair", 26)}ratio    Lc  note`);
  for (const [a, b, note] of rows) {
    const [x, y] = [parseHex(c[a]), parseHex(c[b])];
    console.log(`${pad(a + " on " + b, 26)}${f(ratio(x, y)).padStart(5)}  ${f(apca(x, y), 0).padStart(4)}  ${note}`);
  }
  const [y, r, g, o] = [c.yellow, c.red, c.green, c.orange].map(parseHex);
  console.log(`\naccent yellow and warning yellow are the same value (${c.yellow}): dE 0.0, one hue with two jobs.`);
  console.log(`green / red     dE normal ${f(dE(g, r), 1)}  deutan ${f(dE(simulate(g, "deutan"), simulate(r, "deutan")), 1)}  protan ${f(dE(simulate(g, "protan"), simulate(r, "protan")), 1)}`);
  console.log(`yellow / orange dE normal ${f(dE(y, o), 1)}  deutan ${f(dE(simulate(y, "deutan"), simulate(o, "deutan")), 1)}  protan ${f(dE(simulate(y, "protan"), simulate(o, "protan")), 1)}`);
}

// ---------- main ---------------------------------------------------------------------------------
if (section === "oklch") {
  const [L, C, H] = positional.slice(1).map(Number);
  const { rgb, inGamut } = oklchToRgb(L, C, H);
  console.log(`${toHex(rgb)}${inGamut ? "" : "  (out of sRGB gamut, clipped)"}`);
} else if (section === "measure") {
  // measure FG BG, or measure FG TINT ALPHA BASE for text on a wash composited over a known ground.
  const [fgArg, bgArg, alphaArg, baseArg] = positional.slice(1);
  const fg = parseHex(fgArg);
  const bg = alphaArg === undefined ? parseHex(bgArg) : over(parseHex(bgArg) ?? [0, 0, 0], Number(alphaArg), parseHex(baseArg) ?? [0, 0, 0]);
  if (!fg || !bg || (alphaArg !== undefined && (!parseHex(bgArg) || !parseHex(baseArg))))
    throw new Error("usage: measure '#fg' '#bg'  or  measure '#fg' '#tint' 0.14 '#base'");
  const [L, C, H] = oklch(fg);
  console.log(`${toHex(fg)} on ${toHex(bg)}: ${f(ratio(fg, bg))}:1, APCA Lc ${f(apca(fg, bg), 0)}; foreground OKLCH ${f(L, 3)} ${f(C, 3)} ${f(H, 0)}`);
} else if (section === "legacy") {
  legacy();
} else {
  const themes = loadTokens();
  const byTheme = { light: themes.light, dark: themes.dark };
  let fails = 0;
  if (!section || section === "contrast") fails = contrast(byTheme);
  if (!section || section === "distinct") distinct(byTheme);
  if (!section || section === "neutrals") neutrals(themes);
  if (section && !["contrast", "distinct", "neutrals"].includes(section)) {
    console.error(`unknown section '${section}' (contrast, distinct, neutrals, legacy, measure, oklch)`);
    process.exit(2);
  }
  process.exit(fails ? 1 : 0);
}
