// SPDX-License-Identifier: GPL-3.0-or-later
// Rows that open something (src/rows.css, owner 2026-12-07): the row link stretched over its row, the
// fill that sweeps in once on hover and fades on leave, the chevron, the press, the focus ring round
// the row, and reduced motion. A row with no row link has no hover at all.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(PKG, "package.json"));

async function loadStylesheet(id, base) {
  let file;
  if (id.startsWith(".") || id.startsWith("/")) {
    file = path.resolve(base, id);
  } else if (id === "tailwindcss") {
    file = require.resolve("tailwindcss/index.css");
  } else {
    file = createRequire(path.join(base, "index.js")).resolve(id);
  }
  return {
    path: file,
    base: path.dirname(file),
    content: await readFile(file, "utf8"),
  };
}

let css;
before(async () => {
  const tailwind = await import(require.resolve("tailwindcss"));
  const compile = tailwind.compile ?? tailwind.default.compile;
  const entry = path.join(PKG, "index.css");
  const compiler = await compile(await readFile(entry, "utf8"), {
    base: PKG,
    from: entry,
    loadStylesheet,
  });
  css = compiler.build([]);
});

/** The declarations of the first rule whose selector matches. */
function block(selector) {
  const match = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `no rule for ${selector}`);
  return match[1];
}

describe("a row that opens something", () => {
  it("makes the row the link's containing block only when it holds a row link", () => {
    const host = block(
      String.raw`\[data-row\]:has\(\[data-slot="row-link"\]\)`,
    );
    assert.match(host, /position: relative;/);
    assert.match(host, /isolation: isolate;/);
  });

  it("stretches the link over the row and rings the row, inside it, on keyboard focus", () => {
    const overlay = block(
      String.raw`\[data-slot="row-link"\]::before,\s*\[data-slot="row-link"\]::after`,
    );
    assert.match(overlay, /position: absolute;/);
    assert.match(overlay, /inset-block: 0;/);
    const ring = block(
      String.raw`\[data-slot="row-link"\]:focus-visible::after`,
    );
    assert.match(ring, /outline: 2px solid var\(--theme-focus-ring\);/);
    assert.match(ring, /outline-offset: -2px;/);
    assert.match(
      block(String.raw`\[data-slot="row-link"\]:focus-visible`),
      /outline-style: none;/,
    );
  });

  it("sweeps the fill in from the inline start on the tokens, and fades it on leave", () => {
    const rest = block(String.raw`\[data-slot="row-link"\]::before`);
    assert.match(rest, /z-index: -1;/);
    assert.match(rest, /scale: 0 1;/);
    assert.match(rest, /opacity: 0;/);
    assert.match(
      rest,
      /background-color: var\(--row-fill, var\(--theme-row-hover\)\);/,
    );
    // Leaving: the opacity fades, the scale folds away only after it, so it never sweeps back.
    assert.match(
      rest,
      /opacity var\(--duration-fast\) var\(--ease-standard\),\s*scale 0s linear var\(--duration-fast\)/,
    );
    const hover = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\]::before,\s*\[data-slot="row-link"\]:hover::before`,
    );
    assert.match(hover, /scale: 1 1;/);
    assert.match(hover, /scale var\(--duration-base\) var\(--ease-standard\)/);
    assert.doesNotMatch(hover, /infinite/);
  });

  it("deepens the fill one step while pressed", () => {
    assert.match(
      block(String.raw`\[data-slot="row-link"\]:active::before`),
      /background-color: var\(--row-fill-pressed, var\(--theme-row-pressed\)\);/,
    );
  });

  it("slides the chevron 4px toward the end and gives it the body ink, never under reduced motion", () => {
    const hover = block(
      String.raw`:where\(\[data-row\]:hover\) \[data-slot="row-link"\] \[data-part="row-chevron"\],\s*\[data-slot="row-link"\]:is\(:hover, :focus-visible\) \[data-part="row-chevron"\]`,
    );
    assert.match(hover, /translate: 0\.25rem -50%;/);
    assert.match(hover, /color: var\(--theme-foreground\);/);
    assert.match(
      block(
        String.raw`\[data-motion="reduced"\] \[data-slot="row-link"\]::before`,
      ),
      /transition: none;/,
    );
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-slot="row-link"\] \[data-part="row-chevron"\] \{\s*translate: 0 -50% !important;/,
    );
  });

  it("keeps a control in the row above the link", () => {
    const control = block(String.raw`\[data-slot="row-control"\]`);
    assert.match(control, /position: relative;/);
    assert.match(control, /z-index: 1;/);
  });

  it("opens the whole row in view from a pinned first cell, with the fill as the row's background", () => {
    // The sticky cell holds the overlay: it reaches the frame's visible width from there.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::after`),
      /inset-inline-end: calc\(100% - 100cqw\);/,
    );
    // No sweep from inside the cell, which stands above the rest of the row and would cover it.
    assert.match(
      block(String.raw`\[data-row-pin\] \[data-slot="row-link"\]::before`),
      /content: none;/,
    );
    assert.match(
      block(String.raw`\[data-row-pin\]`),
      /background-color: var\(--row-pin-ground, var\(--theme-surface\)\);/,
    );
    assert.match(
      block(
        String.raw`\[data-row\]:has\(> \[data-row-pin\] \[data-slot="row-link"\]\):hover,\s*\[data-row\]:hover > \[data-row-pin\]:has\(\[data-slot="row-link"\]\)`,
      ),
      /background-color: var\(--row-fill, var\(--theme-row-hover\)\);/,
    );
    assert.match(
      block(
        String.raw`\[data-row\]:has\(> \[data-row-pin\] \[data-slot="row-link"\]\):active,\s*\[data-row\]:active > \[data-row-pin\]:has\(\[data-slot="row-link"\]\)`,
      ),
      /background-color: var\(--row-fill-pressed, var\(--theme-row-pressed\)\);/,
    );
  });

  it("has no glow, edge strip, pulse or scale of the row", () => {
    const rows = css.slice(css.indexOf('[data-slot="row-link"]'));
    assert.doesNotMatch(
      rows.slice(0, 6000),
      /box-shadow|border-inline-start|animation:|scale: 1\.0/,
    );
  });
});
