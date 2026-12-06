// SPDX-License-Identifier: GPL-3.0-or-later
// The geometry the group and home folder pictures share (redesign-users 1.2, 1.3): points, straight
// strokes and words cut to fit. Development only (UI-11).

export interface Point {
  x: number;
  y: number;
}

/** A straight path through the points, as the `d` of one stroke. */
export const through = (...points: readonly Point[]) =>
  points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${String(p.x)} ${String(p.y)}`)
    .join(" ");

/** Text cut to fit: the picture is a sketch, the page's words say it in full. */
export function fit(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : text;
}
