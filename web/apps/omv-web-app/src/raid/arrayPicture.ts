// SPDX-License-Identifier: GPL-3.0-or-later
// The pure parts of the RAID pictures (docs/design/redesign-raid.md 1): how an mdadm level lays
// blocks of files on its disks, for its glyph and the array's bracket, and where each member of an
// array stands. The pictures are drawings; the words beside them say the same facts.
import type { KnownLevel } from "./raidModel.ts";

/** A block on a disk: a letter is a piece of a file, the same letter twice a copy; P and Q parity. */
export interface LevelBlock {
  letter: string;
  parity: boolean;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * The blocks a level puts on each disk, three rows, for its glyph (1.1). mdadm's mirror keeps a copy
 * on every disk; parity moves one disk to the left each row; a join fills one disk before the next.
 */
export function levelBlocks(
  level: KnownLevel,
  disks: number,
): (LevelBlock | null)[][] {
  const letter = (i: number): LevelBlock => ({
    letter: LETTERS[i % LETTERS.length] ?? "?",
    parity: false,
  });
  const parity = (name: "P" | "Q"): LevelBlock => ({
    letter: name,
    parity: true,
  });
  const rows: (LevelBlock | null)[][] = [];
  let next = 0;
  for (let r = 0; r < 3; r += 1) {
    const row: (LevelBlock | null)[] = [];
    // Parity moves one disk to the left each row; RAID4 keeps it on the last disk.
    const p =
      level === "raid4" ? disks - 1 : (disks - 1 - (r % disks) + disks) % disks;
    const q = (p + 1) % disks;
    for (let d = 0; d < disks; d += 1) {
      if (level === "raid1") {
        row.push(letter(r));
      } else if (level === "raid10") {
        row.push(letter(r * Math.ceil(disks / 2) + Math.floor(d / 2)));
      } else if (level === "linear") {
        // A join fills the first disk before the next one.
        row.push(d === 0 ? letter(r) : d === 1 && r === 0 ? letter(3) : null);
      } else if ((level === "raid5" || level === "raid4") && d === p) {
        row.push(parity("P"));
      } else if (level === "raid6" && (d === p || d === q)) {
        row.push(parity(d === p ? "P" : "Q"));
      } else {
        row.push(letter(next));
        next += 1;
      }
    }
    rows.push(row);
  }
  return rows;
}

/** The least number of disks each level's glyph draws, and the most. */
export function glyphDiskCount(level: KnownLevel, chosen: number): number {
  const least =
    level === "raid6" || level === "raid10" ? 4 : level === "raid5" ? 3 : 2;
  return Math.min(5, Math.max(least, chosen));
}

/** The glyph's geometry, as Add storage's way glyph (WAY_COLUMN, WAY_GAP, WAY_TALL). */
export const LEVEL_COLUMN = 14;
export const LEVEL_GAP = 4;
export const LEVEL_TALL = 40;

export const levelWidth = (disks: number): number =>
  disks * LEVEL_COLUMN + (disks - 1) * LEVEL_GAP;

// ---- The array's members (1) ---------------------------------------------------------------------

/** What a member is doing, as the picture draws it: 0.3's roles, and a slot whose disk is missing. */
export type PictureRole =
  "working" | "rebuilding" | "spare" | "failed" | "missing" | "joining";

export interface PictureMember {
  /** Stable, and drawn under the disk: "sdb"; empty for a missing disk. */
  id: string;
  role: PictureRole;
  /** The drive's kind, `disk` when not known. */
  shape: "hdd" | "ssd" | "nvme" | "disk";
  /** Being added now (Add a disk's preview): outlined in the action stroke, as a joining disk is. */
  adding?: boolean;
  /** 0 to 100, a rebuilding member's progress. */
  progress?: number;
}

/**
 * The members in the order they stand: those in the array (working, rebuilding, failed, missing,
 * joining) under the bracket in their order, then the spares a step apart.
 */
export function arrayOrder(members: readonly PictureMember[]): {
  inside: PictureMember[];
  spares: PictureMember[];
} {
  return {
    inside: members.filter((m) => m.role !== "spare"),
    spares: members.filter((m) => m.role === "spare"),
  };
}
