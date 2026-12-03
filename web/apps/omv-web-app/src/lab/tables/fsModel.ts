// SPDX-License-Identifier: GPL-3.0-or-later
// The file systems table prototype's data and pure logic (docs/design/redesign-add-storage.md 2):
// development only (UI-11). Fixtures agree with the Add storage prototype's disks: the system drive on
// nvme0n1, Data on sda used by three shared folders, the old laptop SSD sdd holding old-pc, and a USB
// disk sdg holding an XFS file system from another machine. No server data is read here.
//
// Where each figure would come from (style guide 10, rule 17): rows, sizes, percentages and the
// warning level from `FileSystemMgmt.getList`; the found ones from `FileSystemMgmt.enumerateFilesystems`
// less those set up; the shared folders count from `ShareMgmt.getList` (its `mntentref`); "in use by
// other settings" from the row's `_used` when no folder accounts for it; the disk's kind from the
// drive-kind store.
import type { Health } from "./model.ts";
import { byHealth } from "./model.ts";

export type DiskKind = "hdd" | "ssd" | "nvme" | "usb";

export type FsState = "ok" | "missing" | "notMounted";

export interface FsRow {
  id: string;
  /** The label, or null when it has none: then it is called "EXT4 on sda1". */
  label: string | null;
  /** The format as OMV names it: "EXT4", "NTFS". */
  type: string;
  /** The partition it is on: "sda1". */
  device: string;
  disk: { device: string; kind: DiskKind };
  system?: boolean;
  state: FsState;
  /** Null when there is no reading (not mounted, or missing). */
  sizeGiB: number | null;
  usedPercent: number | null;
  /** The warning level in percent; 0 never warns. */
  level: number;
  /** Shared folders on it, or "other" when OMV says it is used and no folder accounts for it. */
  folders: number | "other";
}

const SYSTEM: FsRow = {
  id: "system",
  label: "System drive",
  type: "EXT4",
  device: "nvme0n1p1",
  disk: { device: "nvme0n1", kind: "nvme" },
  system: true,
  state: "ok",
  sizeGiB: 18.8,
  usedPercent: 10,
  level: 85,
  folders: 0,
};

const DATA: FsRow = {
  id: "data",
  label: "Data",
  type: "EXT4",
  device: "sda1",
  disk: { device: "sda", kind: "hdd" },
  state: "ok",
  sizeGiB: 7.8,
  usedPercent: 6,
  level: 85,
  folders: 3,
};

const FOUND: FsRow[] = [
  {
    id: "old-pc",
    label: "old-pc",
    type: "NTFS",
    device: "sdd1",
    disk: { device: "sdd", kind: "ssd" },
    state: "notMounted",
    sizeGiB: null,
    usedPercent: null,
    level: 0,
    folders: 0,
  },
  {
    id: "sdg1",
    label: null,
    type: "XFS",
    device: "sdg1",
    disk: { device: "sdg", kind: "usb" },
    state: "notMounted",
    sizeGiB: null,
    usedPercent: null,
    level: 0,
    folders: 0,
  },
];

export type FsTableCase = "normal" | "warning" | "missing" | "empty";

/** The rows each case shows. */
export function fsRows(which: FsTableCase): FsRow[] {
  switch (which) {
    case "normal":
      return [SYSTEM, DATA, ...FOUND];
    case "warning":
      return [SYSTEM, { ...DATA, usedPercent: 88 }, ...FOUND];
    case "missing":
      return [
        SYSTEM,
        { ...DATA, state: "missing", sizeGiB: null, usedPercent: null },
        ...FOUND,
      ];
    case "empty":
      return [SYSTEM];
  }
}

export function fsName(row: FsRow): string {
  return row.label ?? `${row.type} on ${row.device}`;
}

export function isMounted(row: FsRow): boolean {
  return row.state !== "notMounted";
}

/** At or past its warning level (a level of 0 never warns). */
export function pastLevel(row: FsRow): boolean {
  return (
    row.state === "ok" &&
    row.level > 0 &&
    row.usedPercent !== null &&
    row.usedPercent >= row.level
  );
}

export function fsHealth(row: FsRow): Health {
  if (row.state === "missing") {
    return "critical";
  }
  if (row.state === "notMounted") {
    return "unknown";
  }
  return pastLevel(row) ? "warning" : "ok";
}

export function freeGiB(row: FsRow): number | null {
  if (row.sizeGiB === null || row.usedPercent === null) {
    return null;
  }
  return Math.round(row.sizeGiB * (1 - row.usedPercent / 100) * 10) / 10;
}

/** Status first, then the fullest (2): a missing one, then one past its level, then the rest. */
export function sortFs(rows: readonly FsRow[]): FsRow[] {
  return [...rows].sort(
    (a, b) =>
      byHealth(fsHealth(a), fsHealth(b)) ||
      (b.usedPercent ?? -1) - (a.usedPercent ?? -1),
  );
}

export interface FsGroup {
  id: "mounted" | "found";
  name: string;
  description?: string;
  rows: FsRow[];
}

/** One table, two groups: Mounted, then Found on the disks, not mounted (2). */
export function groupFs(rows: readonly FsRow[]): FsGroup[] {
  const sorted = sortFs(rows);
  const groups: FsGroup[] = [
    {
      id: "mounted",
      name: "Mounted",
      rows: sorted.filter(isMounted),
    },
    {
      id: "found",
      name: "Found on the disks, not mounted",
      description:
        "They are on the disks but not set up on this NAS. Mounting one changes nothing on its disk.",
      rows: sorted.filter((r) => !isMounted(r)),
    },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

export interface FsSentence {
  text: string;
  status?: Health;
}

/**
 * The summary (2): how many are mounted ("2 file systems."), what is wrong worst first, how full the fullest is, and how
 * many more were found. Complete sentences, never a list of fragments.
 */
export function fsSummary(rows: readonly FsRow[]): FsSentence[] {
  const mounted = rows.filter(isMounted);
  const found = rows.filter((r) => !isMounted(r));
  const out: FsSentence[] = [];
  const storage = mounted.filter((r) => !r.system);
  if (storage.length === 0) {
    // The table's empty state says what is missing; the summary says only what is there.
    out.push({ text: "Only the system drive is mounted." });
  } else {
    out.push({
      text:
        mounted.length === 1
          ? "1 file system."
          : `${String(mounted.length)} file systems.`,
    });
  }
  for (const row of mounted.filter((r) => r.state === "missing")) {
    out.push({
      text: `${fsName(row)} is missing: its disk may be disconnected or have failed.`,
      status: "critical",
    });
  }
  const past = mounted.filter(pastLevel);
  for (const row of past) {
    out.push({
      text: `${fsName(row)} is ${String(row.usedPercent)}% full, past its warning level of ${String(row.level)}%.`,
      status: "warning",
    });
  }
  const read = mounted.filter((r) => r.usedPercent !== null);
  const fullest = [...read].sort(
    (a, b) => (b.usedPercent ?? 0) - (a.usedPercent ?? 0),
  )[0];
  if (fullest && past.length === 0 && storage.length > 0) {
    out.push({ text: `The fullest is ${String(fullest.usedPercent)}% full.` });
  }
  if (found.length > 0) {
    out.push({
      text:
        found.length === 1
          ? "1 more was found on a disk and is not mounted."
          : `${String(found.length)} more were found on the disks and are not mounted.`,
    });
  }
  return out;
}
