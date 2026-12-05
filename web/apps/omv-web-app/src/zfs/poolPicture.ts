// SPDX-License-Identifier: GPL-3.0-or-later
// The pure parts of the ZFS pictures (docs/design/redesign-zfs.md 1): how a pool's layouts lay
// blocks on their disks, how ZFS's roles are drawn, how the pool's space splits by file system, and
// where each snapshot stands on its line. The pictures are drawings; the words beside them say the
// same facts.
import {
  blockRows,
  type BlockScheme,
  type LevelBlock,
  type PictureRole,
} from "../raid/arrayPicture.ts";
import type { LayoutKey, Role } from "./zfsModel.ts";

// ---- The layouts' blocks (1.2) -------------------------------------------------------------------

const LAYOUT_SCHEME: Readonly<Record<LayoutKey, BlockScheme | null>> = {
  mirror: "copy",
  raidz1: { parity: 1 },
  raidz2: { parity: 2 },
  raidz3: { parity: 3 },
  single: "spread",
  stripe: "spread",
  draid: null,
  other: null,
};

/** The blocks a layout puts on each of its disks, three rows; null when they are not drawn. */
export function layoutBlocks(
  layout: LayoutKey,
  disks: number,
): (LevelBlock | null)[][] | null {
  const scheme = LAYOUT_SCHEME[layout];
  return scheme ? blockRows(scheme, Math.max(1, disks)) : null;
}

const GLYPH_LEAST: Readonly<Record<LayoutKey, number>> = {
  mirror: 2,
  raidz1: 3,
  raidz2: 4,
  raidz3: 5,
  single: 1,
  stripe: 2,
  draid: 3,
  other: 2,
};

/** How many disks a layout's glyph draws: as many as are ticked, within the layout's range. */
export function layoutGlyphDisks(layout: LayoutKey, chosen: number): number {
  const least = GLYPH_LEAST[layout];
  return Math.min(Math.max(least + 1, 5), Math.max(least, chosen));
}

// ---- Roles (1.1) ---------------------------------------------------------------------------------

/** How the picture draws each of ZFS's roles (phase-5-zfs 0.4). */
export const PICTURE_ROLE: Readonly<Record<Role, PictureRole>> = {
  working: "working",
  workingErrors: "errors",
  rebuilding: "rebuilding",
  failing: "failed",
  failed: "failed",
  missing: "missing",
  removed: "failed",
  offline: "offline",
  spare: "spare",
  standingIn: "working",
  other: "working",
};

// ---- The space bar (1.3) -------------------------------------------------------------------------

export interface SpacePart {
  /** The file system's name after the pool's: "media". */
  name: string;
  used: number;
  /** Its size limit in bytes, or null. */
  limit?: number | null;
}

export interface SpaceSegment {
  key: string;
  /** "fs" a file system shown by name, "others" the ones folded together, "own" the pool's own folder. */
  kind: "fs" | "others" | "own";
  name: string;
  used: number;
  /** 1 to 4: the series it is drawn in; 0 in the muted context colour. */
  series: 0 | 1 | 2 | 3 | 4;
  limit: number | null;
  /** How many file systems "others" folds together. */
  count: number;
}

/**
 * The bar's segments, largest first: at most four series (style guide, charts), so beyond three
 * named file systems the rest fold into one "others" segment in the fourth. With `highlight`, that
 * file system alone keeps a colour and every other one folds into a muted "others". The pool's own
 * folder comes last, muted, when it holds anything.
 */
export function spaceSegments(
  parts: readonly SpacePart[],
  ownFolder: number,
  highlight?: string,
): SpaceSegment[] {
  const sorted = [...parts]
    .filter((p) => p.used > 0 || p.name === highlight)
    .sort((a, b) => b.used - a.used || a.name.localeCompare(b.name));
  const out: SpaceSegment[] = [];
  if (highlight !== undefined) {
    const mine = sorted.find((p) => p.name === highlight);
    const rest = sorted.filter((p) => p.name !== highlight);
    if (mine) {
      out.push({
        key: `fs-${mine.name}`,
        kind: "fs",
        name: mine.name,
        used: mine.used,
        series: 1,
        limit: mine.limit ?? null,
        count: 1,
      });
    }
    const others = rest.reduce((sum, p) => sum + p.used, 0) + ownFolder;
    if (others > 0) {
      out.push({
        key: "others",
        kind: "others",
        name: "",
        used: others,
        series: 0,
        limit: null,
        count: rest.length,
      });
    }
    return out;
  }
  const named = sorted.length > 4 ? sorted.slice(0, 3) : sorted;
  named.forEach((p, i) => {
    out.push({
      key: `fs-${p.name}`,
      kind: "fs",
      name: p.name,
      used: p.used,
      series: (i + 1) as 1 | 2 | 3 | 4,
      limit: p.limit ?? null,
      count: 1,
    });
  });
  if (sorted.length > 4) {
    const rest = sorted.slice(3);
    out.push({
      key: "others",
      kind: "others",
      name: "",
      used: rest.reduce((sum, p) => sum + p.used, 0),
      series: 4,
      limit: null,
      count: rest.length,
    });
  }
  if (ownFolder > 0) {
    out.push({
      key: "own",
      kind: "own",
      name: "",
      used: ownFolder,
      series: 0,
      limit: null,
      count: 0,
    });
  }
  return out;
}

/**
 * Where each segment starts and how wide it is on a bar `width` wide, with `gap` between segments.
 * Any segment that holds something is at least `least` wide, so a small file system is still seen;
 * the free part takes what is left.
 */
export function spaceLayout(
  segments: readonly SpaceSegment[],
  total: number,
  width: number,
  gap = 2,
  least = 3,
): { x: number; w: number }[] {
  if (total <= 0 || segments.length === 0) {
    return segments.map(() => ({ x: 0, w: 0 }));
  }
  let x = 0;
  return segments.map((s) => {
    const w = Math.max(least, (s.used / total) * width - gap);
    const box = { x, w: Math.min(w, Math.max(0, width - x)) };
    x += box.w + gap;
    return box;
  });
}

// ---- The snapshot line (1.4) ---------------------------------------------------------------------

const NAS_DATE = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})$/;

/** The time a snapshot named by the NAS (`YYYY-MM-DD_HH-MM-SS`, local time) was taken; else null. */
export function snapshotTime(name: string): number | null {
  const m = NAS_DATE.exec(name);
  if (!m) {
    return null;
  }
  const [, y, mo, d, h, mi, s] = m.map(Number);
  const t = new Date(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0, s ?? 0);
  return Number.isNaN(t.getTime()) ? null : t.getTime();
}

/**
 * Where each snapshot stands between `start` and `end` (the x of Now), in the server's order: at its
 * time when its name is the NAS's date form and the times agree with the order, else evenly between
 * its placed neighbours. Points stay at least `least` apart, and none passes `end - least`.
 */
export function snapshotPositions(
  names: readonly string[],
  now: number,
  start: number,
  end: number,
  least = 10,
): number[] {
  const n = names.length;
  if (n === 0) {
    return [];
  }
  const times = names.map(snapshotTime);
  // Times must rise with the order; a time out of order is not trusted.
  let last = -Infinity;
  const trusted = times.map((t) => {
    if (t === null || t < last || t > now) {
      return null;
    }
    last = t;
    return t;
  });
  const first = trusted.find((t) => t !== null) ?? null;
  const span = first === null ? 0 : now - first;
  const room = end - least - start;
  const raw: (number | null)[] = trusted.map((t) =>
    t === null || span <= 0
      ? null
      : start + ((t - (first ?? now)) / span) * room,
  );
  // A name not in the date form stands evenly between its placed neighbours (or the ends).
  if (raw.every((x) => x === null)) {
    return names.map((_, i) =>
      n === 1 ? start + room : start + (i / (n - 1)) * room,
    );
  }
  const xs = [...raw];
  for (let i = 0; i < n; i += 1) {
    if (xs[i] !== null) {
      continue;
    }
    let j = i;
    while (j < n && xs[j] === null) {
      j += 1;
    }
    const left = i === 0 ? start : (xs[i - 1] ?? start);
    const right = j < n ? (xs[j] ?? start + room) : start + room;
    const gaps = j - i + (i === 0 ? 0 : 1);
    for (let k = i; k < j; k += 1) {
      const step = i === 0 ? k - i : k - i + 1;
      xs[k] = left + ((right - left) * step) / Math.max(1, gaps);
    }
    i = j - 1;
  }
  // Keep them apart: push right, then pull back from Now.
  const out = xs.map((x) => x ?? start);
  for (let i = 1; i < n; i += 1) {
    out[i] = Math.max(out[i] ?? start, (out[i - 1] ?? start) + least);
  }
  const limit = start + room;
  for (let i = n - 1; i >= 0; i -= 1) {
    const cap = i === n - 1 ? limit : (out[i + 1] ?? limit) - least;
    out[i] = Math.min(out[i] ?? start, cap);
  }
  return out.map((x) => Math.round(x * 10) / 10);
}
