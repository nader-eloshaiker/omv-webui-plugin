// SPDX-License-Identifier: GPL-3.0-or-later
// The service pages' shared rules (docs/design/redesign-services.md 2): how many names a sentence
// shows before "and 2 more" (2.4), and how they are split for the words. Pure; the words come from the
// locale (useServiceWords).

/** At most this many names in a sentence; the rest are counted (2.4). */
export const NAMED = 5;

/**
 * The names a sentence shows: `head` joined with commas, then `last`, or the count of the rest when
 * there are more than `most`. One name is `last` alone; none is all empty.
 */
export function listParts(
  names: readonly string[],
  most = NAMED,
): { head: string[]; last: string | null; more: number } {
  if (names.length > most) {
    return {
      head: names.slice(0, most),
      last: null,
      more: names.length - most,
    };
  }
  if (names.length === 0) {
    return { head: [], last: null, more: 0 };
  }
  return {
    head: names.slice(0, -1),
    last: names[names.length - 1] ?? null,
    more: 0,
  };
}
