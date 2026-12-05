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
 * How a layout lays blocks on its disks: a copy on every disk, spread with no copy, mirrored pairs,
 * one disk filled before the next, or spread with 1 to 3 parity blocks a row (`fixed`: always on the
 * last disks, as RAID4; otherwise moving one disk to the left each row).
 */
export type BlockScheme =
  "copy" | "spread" | "pairs" | "join" | { parity: 1 | 2 | 3; fixed?: boolean };

const PARITY_NAMES = ["P", "Q", "R"] as const;

/** The blocks a scheme puts on each disk, three rows: a column per disk. */
export function blockRows(
  scheme: BlockScheme,
  disks: number,
): (LevelBlock | null)[][] {
  const letter = (i: number): LevelBlock => ({
    letter: LETTERS[i % LETTERS.length] ?? "?",
    parity: false,
  });
  const rows: (LevelBlock | null)[][] = [];
  let next = 0;
  for (let r = 0; r < 3; r += 1) {
    const row: (LevelBlock | null)[] = [];
    // The first parity block moves one disk to the left each row; the others follow it.
    const first =
      typeof scheme === "object"
        ? scheme.fixed
          ? disks - scheme.parity
          : (disks - 1 - (r % disks) + disks) % disks
        : -1;
    for (let d = 0; d < disks; d += 1) {
      const p =
        typeof scheme === "object" ? (d - first + disks) % disks : disks;
      if (scheme === "copy") {
        row.push(letter(r));
      } else if (scheme === "pairs") {
        row.push(letter(r * Math.ceil(disks / 2) + Math.floor(d / 2)));
      } else if (scheme === "join") {
        // A join fills the first disk before the next one.
        row.push(d === 0 ? letter(r) : d === 1 && r === 0 ? letter(3) : null);
      } else if (typeof scheme === "object" && p < scheme.parity) {
        row.push({ letter: PARITY_NAMES[p] ?? "P", parity: true });
      } else {
        row.push(letter(next));
        next += 1;
      }
    }
    rows.push(row);
  }
  return rows;
}

const LEVEL_SCHEME: Record<KnownLevel, BlockScheme> = {
  raid1: "copy",
  raid0: "spread",
  raid10: "pairs",
  linear: "join",
  raid5: { parity: 1 },
  raid4: { parity: 1, fixed: true },
  raid6: { parity: 2 },
};

/**
 * The blocks a level puts on each disk, three rows, for its glyph (1.1). mdadm's mirror keeps a copy
 * on every disk; parity moves one disk to the left each row; a join fills one disk before the next.
 */
export function levelBlocks(
  level: KnownLevel,
  disks: number,
): (LevelBlock | null)[][] {
  return blockRows(LEVEL_SCHEME[level], disks);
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
  | "working"
  | "errors"
  | "rebuilding"
  | "spare"
  | "failed"
  | "missing"
  | "offline"
  | "joining";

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
  /** The word under the disk instead of its role's: ZFS's "Failing" or "Removed" for a failed role. */
  label?: string;
  /** A short line under the role, small: "Was sdb" when a disk takes another's place. */
  note?: string;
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

// ---- A group's geometry (the large picture), shared with the ZFS pool picture ---------------------

/** The large picture's slots: a disk's width, the step before the spares, where drives stand. */
export const GROUP = {
  slot: 68,
  spareGap: 22,
  driveTop: 78,
  driveH: 56,
  bracket: 66,
} as const;

const DEVICE_Y = GROUP.driveTop + GROUP.driveH + 16;
const BAR_Y = DEVICE_Y + 15 + 7;
const NOTE_Y = BAR_Y + 16;

/** The y of a group's drives' feet. */
export const GROUP_DRIVE_FOOT = GROUP.driveTop + GROUP.driveH;

/** How wide a large group is: its members in a row, the spares a step apart. */
export function arrayGroupWidth(members: readonly PictureMember[]): number {
  const { inside, spares } = arrayOrder(members);
  return (
    inside.length * GROUP.slot +
    (spares.length > 0
      ? (inside.length > 0 ? GROUP.spareGap : 0) + spares.length * GROUP.slot
      : 0)
  );
}

/**
 * Where a large group's drawing starts and how tall it is: with its words, a line more for notes
 * (a spare's "Waits" when `spareNote`, a member's own note); a ghost from just over its bracket.
 */
export function arrayGroupBox(
  members: readonly PictureMember[],
  spareNote: boolean,
  words: boolean,
  ghost: boolean,
): { top: number; height: number; shown: number } {
  const notes = members.some(
    (m) => Boolean(m.note) || (m.role === "spare" && spareNote),
  );
  const height =
    ghost || !words ? GROUP_DRIVE_FOOT + 2 : notes ? NOTE_Y + 4 : BAR_Y + 6;
  const top = ghost ? GROUP.bracket - 8 : 0;
  return { top, height, shown: height - top };
}
