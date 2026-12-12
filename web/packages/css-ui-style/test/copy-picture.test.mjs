// SPDX-License-Identifier: GPL-3.0-or-later
// A copy job at work (src/copy-picture.css, redesign-services 1.2): files travel along the line only
// while a run goes on, without end until it stops; at any other time nothing moves, and under reduced
// motion the travelling part is not shown at all.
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

const PICTURE = String.raw`\[data-slot="copy-picture"\]`;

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

describe("a copy job at work", () => {
  it("moves files along the line without end, only while it runs", () => {
    const found = css.match(
      new RegExp(
        `${PICTURE}\\[data-state="running"\\] \\[data-part="travel"\\]\\s*\\{([^}]*)\\}`,
      ),
    );
    assert.ok(found, "a rule for the running line");
    assert.match(found[1], /animation: copy-travel [\d.]+s .+ infinite;/);
    // No other state of the picture has an animation of its own.
    const own = [...css.matchAll(/([^{}]*copy-picture[^{}]*)\{([^}]*)\}/g)];
    for (const [, selector, body] of own) {
      if (/animation:/.test(body)) {
        assert.match(selector, /data-state="running"/);
      }
      assert.doesNotMatch(body, /box-shadow|filter|scale/);
    }
  });

  it("hides the travelling part under reduced motion, by the system setting and by the preference", () => {
    for (const scope of [
      String.raw`@media \(prefers-reduced-motion: reduce\) \{\s*`,
      String.raw`\[data-motion="reduced"\] `,
    ]) {
      assert.match(
        css,
        new RegExp(
          `${scope}${PICTURE} \\[data-part="travel"\\] \\{\\s*display: none;`,
        ),
      );
    }
  });
});
