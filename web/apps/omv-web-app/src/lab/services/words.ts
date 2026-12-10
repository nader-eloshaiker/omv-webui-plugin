// SPDX-License-Identifier: GPL-3.0-or-later
// The service prototypes' words for lists and counts. The pages will take them from the locale.
// Development only (UI-11).

/** A list in words: "Photos, Music and Films", at most `most` names then "and 2 more". */
export function listWords(names: readonly string[], most = 5): string {
  const shown = names.length > most ? names.slice(0, most) : names;
  const rest = names.length - shown.length;
  if (rest > 0) {
    return `${shown.join(", ")} and ${String(rest)} more`;
  }
  return shown.length <= 1
    ? (shown[0] ?? "")
    : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1] ?? ""}`;
}

export const count = (n: number, one: string, many: string) =>
  `${String(n)} ${n === 1 ? one : many}`;

/** Splits words into two lines at the space nearest the middle, for a label in a narrow place. */
export function halves(words: string): string[] {
  const middle = words.length / 2;
  let best = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (
      words[i] === " " &&
      (best < 0 || Math.abs(i - middle) < Math.abs(best - middle))
    ) {
      best = i;
    }
  }
  return best < 0 ? [words] : [words.slice(0, best), words.slice(best + 1)];
}
