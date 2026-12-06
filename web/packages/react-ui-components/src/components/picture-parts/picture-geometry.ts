// SPDX-License-Identifier: GPL-3.0-or-later
// The geometry the shares and users pictures share: points, straight strokes, words cut to fit, and
// the stagger between the lines of a fan. Internal to the library.

interface Point {
  x: number;
  y: number;
}

/** A straight path through the points, as the `d` of one stroke. */
const through = (...points: readonly Point[]) =>
  points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${String(p.x)} ${String(p.y)}`)
    .join(" ");

/** Text cut to fit: the picture is a sketch, the page's words say it in full. */
function fit(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : text;
}

/** The lines of a fan start one stagger step apart (`--motion-stagger`, 45ms). */
const STAGGER_MS = 45;

export { STAGGER_MS, fit, through };
export type { Point };
