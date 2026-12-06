// SPDX-License-Identifier: GPL-3.0-or-later
// The password's strength line in "Add a person" (redesign-users 4, 9 point 2, 10; journal
// 2026-12-06): advice only. It never refuses a password OMV accepts: OMV sets no rule (users 0.7), so
// there is no minimum length here either. The guess is the bits a guesser faces from the length and
// the kinds of character used, with a password of one or two characters repeated, or a well-known
// start, counted as weak. And "Suggest a strong password": four groups of five characters made in the
// browser with crypto.getRandomValues, without the characters that are easy to misread. Pure; nothing
// here keeps, logs or sends a password (UI-6).

export type StrengthWord = "weak" | "fair" | "strong" | "veryStrong";

export interface Strength {
  word: StrengthWord;
  /** How far the line is drawn, 0 to 1. */
  fraction: number;
  /** Characters, as typed (a character outside the basic plane counts once). */
  length: number;
}

const COMMON = /^(password|passw0rd|12345|qwerty|letmein|admin|welcome)/iu;

export function passwordStrength(password: string): Strength {
  const length = [...password].length;
  if (length === 0) {
    return { word: "weak", fraction: 0, length };
  }
  let pool = 0;
  if (/[a-z]/u.test(password)) {
    pool += 26;
  }
  if (/[A-Z]/u.test(password)) {
    pool += 26;
  }
  if (/[0-9]/u.test(password)) {
    pool += 10;
  }
  if (/[^a-zA-Z0-9]/u.test(password)) {
    pool += 33;
  }
  let bits = length * Math.log2(Math.max(pool, 2));
  if (new Set(password).size <= 2 || COMMON.test(password)) {
    bits = Math.min(bits, 20);
  }
  const word: StrengthWord =
    bits < 40
      ? "weak"
      : bits < 60
        ? "fair"
        : bits < 80
          ? "strong"
          : "veryStrong";
  return {
    word,
    fraction: Math.min(1, Math.max(bits / 100, 0.08)),
    length,
  };
}

// No 0 and O, no 1, l and I: a suggestion is read off the screen and typed on a phone.
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * A strong password, made in the browser: twenty characters drawn without bias from ALPHABET, in four
 * groups of five joined by "-" (about 115 bits). `random` fills the bytes; by default the browser's
 * cryptographic generator.
 */
export function suggestPassword(
  random: (bytes: Uint8Array<ArrayBuffer>) => void = (bytes) => {
    crypto.getRandomValues(bytes);
  },
): string {
  const out: string[] = [];
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < 20) {
    const bytes = new Uint8Array(32);
    random(bytes);
    for (const byte of bytes) {
      if (byte < limit && out.length < 20) {
        out.push(ALPHABET.charAt(byte % ALPHABET.length));
      }
    }
  }
  return [0, 5, 10, 15].map((i) => out.slice(i, i + 5).join("")).join("-");
}
