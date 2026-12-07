// SPDX-License-Identifier: GPL-3.0-or-later
// A page's picture at work (src/flow-picture.css, owner 2026-12-07): live, packets ride the cable
// without end and the port lights flicker in ink only; arriving, one packet travels once; under
// reduced motion nothing moves. The dashes it had are gone.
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

const PICTURE = String.raw`\[data-slot="flow-picture"\]`;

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
  css = compiler.build(["flow-dash"]);
});

function rule(selector) {
  const found = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
  assert.ok(found, `a rule for ${selector}`);
  return found[1];
}

function keyframes(name) {
  const found = css.match(
    new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`),
  );
  assert.ok(found, `@keyframes ${name}`);
  return found[1];
}

describe("a page's picture at work", () => {
  it("live, sends packets along the cable and flickers the lights without end", () => {
    assert.match(
      rule(`${PICTURE}\\[data-live="true"\\] \\[data-part="packet"\\]`),
      /animation: flow-packet-there [\d.]+s ease-in-out infinite;/,
    );
    assert.match(
      rule(
        `${PICTURE}\\[data-live="true"\\]\\s*\\[data-way="back"\\]\\s*\\[data-part="packet"\\]`,
      ),
      /animation-name: flow-packet-back;/,
    );
    assert.match(
      rule(`${PICTURE}\\[data-live="true"\\] \\[data-part="light"\\]`),
      /animation: flow-light [\d.]+s linear infinite;/,
    );
  });

  it("arriving, sends one packet once each way, the way back after the way there", () => {
    const once = rule(
      `${PICTURE}:not\\(\\[data-live\\]\\) \\[data-part="packet"\\]`,
    );
    assert.match(
      once,
      /animation: flow-packet-there [\d.]+s ease-in-out 400ms both;/,
    );
    assert.doesNotMatch(once, /infinite/);
  });

  it("moves a packet by its own width, from one plug to the other and back", () => {
    assert.match(keyframes("flow-packet-there"), /0% \{\s*translate: 0 0;/);
    assert.match(keyframes("flow-packet-there"), /translate: 100% 0;/);
    assert.match(keyframes("flow-packet-back"), /0% \{\s*translate: 100% 0;/);
  });

  it("changes a light's ink only, between the area's ink and the faint line, and ends lit", () => {
    const light = keyframes("flow-light");
    const inks = new Set(
      [...light.matchAll(/(\S+): ([^;]+);/g)].map(([, prop, value]) => {
        assert.equal(prop, "background-color");
        return value;
      }),
    );
    assert.deepEqual([...inks].sort(), [
      "var(--area)",
      "var(--color-art-faint)",
    ]);
    assert.match(light, /88%,\s*100% \{\s*background-color: var\(--area\);/);
    const own = [...css.matchAll(/[^{}]*flow-picture[^{}]*\{([^}]*)\}/g)];
    assert.ok(own.length > 0);
    for (const [, body] of own) {
      assert.doesNotMatch(body, /box-shadow|filter|scale/);
    }
  });

  it("stands still under reduced motion, by the system setting and by the preference", () => {
    for (const scope of [
      String.raw`@media \(prefers-reduced-motion: reduce\) \{\s*`,
      String.raw`\[data-motion="reduced"\] `,
    ]) {
      assert.match(
        css,
        new RegExp(
          `${scope}${PICTURE} \\[data-part="packet"\\] \\{\\s*display: none;`,
        ),
      );
      assert.match(
        css,
        new RegExp(
          `${scope}[\\s\\S]{0,120}${PICTURE} \\[data-part="light"\\] \\{\\s*animation-name: none;`,
        ),
      );
    }
  });

  it("has no flowing dash any more", () => {
    assert.doesNotMatch(css, /\.flow-dash|@keyframes flow \{/);
  });
});
