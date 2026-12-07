// SPDX-License-Identifier: GPL-3.0-or-later
// An area's icon (src/areas.css, owner 2026-12-07): no tile behind it, two tones. The outline is the
// area's ink and the inside of its closed shapes the area's fill; an open lucide path stays a line.
// The page's icon arrives once, on the motion tokens.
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

const AREAS = ["brand", "storage", "network", "users", "services", "system"];
const SLOTS = String.raw`:is\(\s*\[data-slot="area-tile"\],\s*\[data-slot="section-icon"\],\s*\[data-slot="area-tile-nav"\],\s*\[data-slot="row-icon"\],\s*\[data-slot="flow-picture"\] \[data-part="device"\]\s*\)`;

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

describe("an area's icon", () => {
  it("takes each area's ink and fill from its tokens", () => {
    for (const area of AREAS) {
      for (const part of ["", "-fill"]) {
        assert.match(
          css,
          new RegExp(
            String.raw`--area${part}: var\(--theme-area-${area}${part}\);`,
          ),
          `${area}${part}`,
        );
      }
    }
    // The wash went with the tiles of a page's picture (FlowPicture, 2026-12-07).
    assert.doesNotMatch(css, /area-wash|area-[a-z]+-wash/);
  });

  it("fills a custom icon's plane with the area's fill", () => {
    assert.match(
      css,
      new RegExp(
        SLOTS +
          String.raw`\s*\[data-slot="icon"\]\s*\[data-part="plane"\] \{\s*fill: var\(--area-fill\);`,
      ),
    );
  });

  it("fills only the closed shapes of a lucide icon, so an open path stays a line", () => {
    const rule = css.match(
      new RegExp(
        SLOTS + String.raw`\s*svg\.lucide\s*:is\(([^)]*)\) \{([^}]*)\}`,
      ),
    );
    assert.ok(rule, "the lucide fill rule is compiled");
    const shapes = rule[1].split(",").map((s) => s.trim());
    assert.deepEqual(shapes, [
      "circle",
      "ellipse",
      "rect",
      "polygon",
      'path[d$="z" i]',
    ]);
    assert.match(rule[2], /fill: var\(--area-fill\);/);
  });

  it("has no tile: no rule of its own paints a ground behind it", () => {
    const own = [
      ...css.matchAll(
        /\[data-slot="(?:area-tile|section-icon|area-tile-nav)"\][^{]*\{([^}]*)\}/g,
      ),
    ];
    assert.ok(own.length > 0);
    for (const [, body] of own) {
      assert.doesNotMatch(body, /background/);
    }
  });

  it("brings the page's icon in once, on the motion tokens", () => {
    assert.match(
      css,
      /\[data-slot="area-tile"\] > svg \{\s*animation: area-icon-in var\(--duration-slow\) var\(--ease-settle\) both;/,
    );
    assert.doesNotMatch(css, /area-tile-in/);
  });
});
