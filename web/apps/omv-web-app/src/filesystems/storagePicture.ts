// SPDX-License-Identifier: GPL-3.0-or-later
// The pure parts of Add storage's pictures (docs/design/redesign-add-storage.md 1.3, 1.4): how a way
// of combining lays blocks of files on its disks, for its glyph, and how a label is cut to fit a
// node. The pictures are drawings; the summary says the same facts in words.
import type { BtrfsProfile } from "./storageChoices.ts";

/** Text cut to fit a node's label: the picture is a sketch; the words are in the summary. */
export function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * The blocks a way puts on each disk, row by row, for its glyph: a letter is a block of files, the
 * same letter twice is a copy, null is space left empty. BTRFS's mirror keeps two copies of each
 * block on two different disks, whatever the count; a join fills one disk before the next.
 */
export function wayBlocks(
  way: BtrfsProfile,
  disks: number,
): (string | null)[][] {
  const letters = "ABCDEFGHIJKL";
  const rows: (string | null)[][] = [];
  for (let r = 0; r < 3; r += 1) {
    const row: (string | null)[] = Array.from({ length: disks }, () => null);
    switch (way) {
      case "raid1": {
        const letter = letters[r] ?? "?";
        row[r % disks] = letter;
        row[(r + 1) % disks] = letter;
        break;
      }
      case "raid10": {
        for (let d = 0; d < disks; d += 1) {
          row[d] = letters[r * 2 + Math.floor(d / 2)] ?? "?";
        }
        break;
      }
      case "raid0": {
        for (let d = 0; d < disks; d += 1) {
          row[d] = letters[r * disks + d] ?? "?";
        }
        break;
      }
      case "single": {
        row[0] = letters[r] ?? "?";
        if (r === 0 && disks > 1) {
          row[1] = "D";
        }
        break;
      }
    }
    rows.push(row);
  }
  return rows;
}

/** How many disks a way's glyph draws: the mirror and stripe needs four; the others two to four. */
export const glyphDisks = (way: BtrfsProfile, chosen: number): number =>
  way === "raid10" ? 4 : Math.min(4, Math.max(2, chosen));

/** The glyph's geometry: a disk's column, the gap between columns, and their height. */
export const WAY_COLUMN = 14;
export const WAY_GAP = 4;
export const WAY_TALL = 40;

/**
 * How much larger a choice card draws its glyph than the band of the outcome picture does: its
 * letters must read on their own (owner, 2026-12-04). The drawing is the same; only the box grows.
 */
export const GLYPH_SCALE = 1.5;

export const wayWidth = (disks: number): number =>
  disks * WAY_COLUMN + (disks - 1) * WAY_GAP;
