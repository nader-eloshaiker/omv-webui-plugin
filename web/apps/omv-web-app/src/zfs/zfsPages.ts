// SPDX-License-Identifier: GPL-3.0-or-later
// The pure parts of the ZFS list, a pool's page and a file system's page (docs/design/redesign-zfs.md
// 1 to 3 and 5): a pool's disks as its picture draws them, the disks' counts in words, the pool's space
// split by file system, what it holds, the list's order (problems first) and the list's summary as
// facts the page puts into words. Nothing here reads or decides a refusal: those stay in zfsModel.ts.
import type { ZfsObject } from "@omv-webui/react-api-omv/generated";
import type {
  PoolClass,
  PoolGroup,
  PoolMember,
} from "../components/molecules/PoolPicture.tsx";
import { naturalCompare } from "../format/format.ts";
import type { SpacePart } from "./poolPicture.ts";
import {
  dataGroups,
  fullLevel,
  isFsRow,
  isVolumeRow,
  isWorking,
  poolRoot,
  protectionOf,
  roleOf,
  type GroupClass,
  type PoolReport,
  type PoolState,
  type ReportDisk,
  type ReportEntry,
  type Role,
  type Status,
} from "./zfsModel.ts";

// ---- A pool's disks, as the picture draws them (1.1) ---------------------------------------------

/** A report name as people read it: its last part, without "-part1". */
export const reportLabel = (name: string): string =>
  (name.split("/").pop() ?? name).replace(/-part\d+$/, "");

const KERNEL_NAME = /^(sd|hd|vd|xvd|nvme|mmcblk)[a-z0-9]+$/;

/**
 * The path a report name stands for, so a disk can be found among the NAS's disks by it: a path as
 * printed, a kernel name under /dev, any other name as a stable by-id link.
 */
export function reportPath(name: string): string {
  if (name.startsWith("/")) {
    return name;
  }
  return KERNEL_NAME.test(name) ? `/dev/${name}` : `/dev/disk/by-id/${name}`;
}

export interface PictureInput {
  /** The name drawn under a disk: "sdb". */
  nameOf: (disk: ReportDisk) => string;
  shapeOf: (disk: ReportDisk) => PoolMember["shape"];
  /** A rebuild's progress, 0 to 100, for the disk being rebuilt onto; null when not known. */
  rebuilt: number | null;
  /** The short line under a disk that takes another's place: "Was sdb". */
  was: (name: string) => string;
  /** The other classes' labels: "Read cache", "Write log". */
  classLabel: (cls: Exclude<GroupClass, "data" | "spares">) => string;
}

export interface PoolPictureData {
  groups: PoolGroup[];
  spares: PoolMember[];
  classes: PoolClass[];
}

function memberOf(
  disk: ReportDisk,
  cls: GroupClass,
  input: PictureInput,
): PoolMember {
  const role = roleOf(disk, cls);
  const member: PoolMember = {
    id: role === "missing" ? "" : input.nameOf(disk),
    role,
    shape: role === "missing" ? "disk" : input.shapeOf(disk),
  };
  if (role === "rebuilding") {
    member.progress = Math.floor(input.rebuilt ?? 0);
  }
  return member;
}

/** One place of a group: a disk, or the pair while one takes the place of another (0.4). */
function placeMembers(
  entry: ReportEntry,
  cls: GroupClass,
  input: PictureInput,
): PoolMember[] {
  if (entry.kind === "disk") {
    return [memberOf(entry.disk, cls, input)];
  }
  if (entry.kind === "replacing") {
    // One slot: the new disk in the old one's place, with the old one's name under it when the old
    // one is still there to be named (a missing disk has only ZFS's number).
    const fresh = memberOf(entry.new, cls, input);
    const role: PoolMember["role"] =
      fresh.role !== "missing" &&
      (entry.new.resilvering || input.rebuilt !== null)
        ? "rebuilding"
        : fresh.role;
    const oldGone = roleOf(entry.old, cls) === "missing";
    return [
      {
        ...fresh,
        role,
        ...(role === "rebuilding"
          ? { progress: Math.floor(input.rebuilt ?? 0) }
          : {}),
        ...(oldGone ? {} : { note: input.was(input.nameOf(entry.old)) }),
      },
    ];
  }
  // A spare standing in: the disk it stands in for, and the spare beside it.
  return [
    memberOf(entry.old, cls, input),
    { ...memberOf(entry.new, cls, input), role: "standingIn" },
  ];
}

/**
 * The pool as its picture draws it (redesign-zfs 1.1), from ZFS's report: each data group with its
 * layout, the spares waiting (a spare standing in is drawn in the group it stands in), and the other
 * classes after them. Null when the report could not be read: the picture then claims nothing.
 */
export function poolPictureOf(
  report: PoolReport,
  input: PictureInput,
): PoolPictureData | null {
  if (!report.known) {
    return null;
  }
  const groups: PoolGroup[] = [];
  const spares: PoolMember[] = [];
  const classes: PoolClass[] = [];
  const others = new Map<
    Exclude<GroupClass, "data" | "spares">,
    PoolMember[]
  >();
  for (const group of report.groups) {
    if (group.class === "data") {
      groups.push({
        layout: group.layout,
        members: group.entries.flatMap((e) => placeMembers(e, "data", input)),
      });
    } else if (group.class === "spares") {
      for (const entry of group.entries) {
        const disk = entry.kind === "disk" ? entry.disk : entry.new;
        if (roleOf(disk, "spares") !== "standingIn") {
          spares.push({ ...memberOf(disk, "spares", input), role: "spare" });
        }
      }
    } else {
      const list = others.get(group.class) ?? [];
      list.push(
        ...group.entries.flatMap((e) => placeMembers(e, group.class, input)),
      );
      others.set(group.class, list);
    }
  }
  for (const [cls, members] of others) {
    classes.push({ label: input.classLabel(cls), members });
  }
  return { groups, spares, classes };
}

/** The groups with one disk drawn offline: the take-offline dialog's picture (redesign-zfs 3.4). */
export function withOffline(
  groups: readonly PoolGroup[],
  id: string,
): PoolGroup[] {
  return groups.map((g) => ({
    ...g,
    members: g.members.map((m) =>
      m.id === id && id !== "" ? { ...m, role: "offline" as const } : m,
    ),
  }));
}

// ---- The disks' counts in words (2) --------------------------------------------------------------

export interface DiskCounts {
  /** The data groups' places. */
  places: number;
  working: number;
  missing: number;
  failed: number;
  offline: number;
  rebuilding: number;
  /** Spares waiting. */
  spares: number;
}

function placeRole(entry: ReportEntry): Role {
  if (entry.kind === "disk") {
    return roleOf(entry.disk, "data");
  }
  const old = roleOf(entry.old, "data");
  const fresh = roleOf(entry.new, "data");
  if (isWorking(old) || (isWorking(fresh) && !entry.new.resilvering)) {
    return "working";
  }
  return entry.new.resilvering ? "rebuilding" : old;
}

/** "2 of 2 working, 1 spare": the data places by what they do, and the spares waiting. */
export function diskCounts(report: PoolReport): DiskCounts | null {
  if (!report.known) {
    return null;
  }
  const counts: DiskCounts = {
    places: 0,
    working: 0,
    missing: 0,
    failed: 0,
    offline: 0,
    rebuilding: 0,
    spares: 0,
  };
  for (const group of dataGroups(report)) {
    for (const entry of group.entries) {
      counts.places += 1;
      const role = placeRole(entry);
      if (isWorking(role)) {
        counts.working += 1;
      } else if (role === "missing") {
        counts.missing += 1;
      } else if (
        role === "failing" ||
        role === "failed" ||
        role === "removed"
      ) {
        counts.failed += 1;
      } else if (role === "offline") {
        counts.offline += 1;
      } else if (role === "rebuilding") {
        counts.rebuilding += 1;
      }
    }
  }
  counts.spares = report.groups
    .filter((g) => g.class === "spares")
    .flatMap((g) => g.entries)
    .filter(
      (e) => e.kind === "disk" && roleOf(e.disk, "spares") === "spare",
    ).length;
  return counts;
}

// ---- The pool's space (1.3) ----------------------------------------------------------------------

export interface PoolSpace {
  /** The space for files: the pool's own folder's used + available (phase-5-zfs 0.2). */
  total: number;
  used: number;
  free: number;
  /** What the pool's own folder holds outside its file systems. */
  own: number;
  /** The file systems and volumes directly on the pool. */
  parts: SpacePart[];
  /** How full, by the pool row's capacity, else by the own folder's figures. */
  percent: number;
}

/** The name after the pool's: "media" of "tank/media". */
export const nameOnPool = (path: string, pool: string): string =>
  path.startsWith(`${pool}/`) ? path.slice(pool.length + 1) : path;

/**
 * The pool's space split by what is directly on it (redesign-zfs 1.3). A file system inside another
 * is counted in its parent's `used`, so only the pool's direct children are parts. Null when the
 * pool's own folder is not in the list.
 */
export function poolSpace(
  rows: readonly ZfsObject[],
  pool: Pick<ZfsObject, "path" | "capacity">,
): PoolSpace | null {
  const root = poolRoot(rows, pool.path);
  if (root === undefined) {
    return null;
  }
  const children = rows.filter(
    (r) =>
      (isFsRow(r) || isVolumeRow(r)) &&
      r !== root &&
      r.path.startsWith(`${pool.path}/`) &&
      !nameOnPool(r.path, pool.path).includes("/"),
  );
  const parts: SpacePart[] = children.map((r) => ({
    name: nameOnPool(r.path, pool.path),
    used: Math.max(0, r.used),
    limit: isFsRow(r) && r.size !== null && r.size > 0 ? r.size : null,
  }));
  const inChildren = parts.reduce((sum, p) => sum + p.used, 0);
  const total = Math.max(0, root.used + root.available);
  const percent =
    pool.capacity ?? (total > 0 ? Math.round((root.used / total) * 100) : 0);
  return {
    total,
    used: root.used,
    free: Math.max(0, root.available),
    own: Math.max(0, root.used - inChildren),
    parts,
    percent,
  };
}

// ---- What a pool holds (2) ----------------------------------------------------------------------

/** At most this many file systems are named in the list's Holds column; the rest are counted. */
const HOLDS_NAMED = 3;

/** The pool's file systems, the pool's own folder left out: the first three, and how many more. */
export function holdsOf(
  rows: readonly ZfsObject[],
  pool: string,
): { shown: ZfsObject[]; more: number } {
  const all = rows.filter(
    (r) => isFsRow(r) && r.path.startsWith(`${pool}/`) && r.poolroot !== true,
  );
  const shown = all.length > HOLDS_NAMED ? all.slice(0, HOLDS_NAMED) : all;
  return { shown, more: all.length - shown.length };
}

/** How many other file systems on the pool share its free space with this one. */
export const otherFileSystems = (
  rows: readonly ZfsObject[],
  fs: Pick<ZfsObject, "path">,
  pool: string,
): number =>
  rows.filter(
    (r) =>
      isFsRow(r) &&
      r.path !== fs.path &&
      r.path.startsWith(`${pool}/`) &&
      r.poolroot !== true,
  ).length;

// ---- The list's order and summary (2) -----------------------------------------------------------

const RANK: Readonly<Record<Status, number>> = {
  critical: 0,
  unknown: 1,
  warning: 2,
  ok: 3,
};

/** The list's order (redesign-zfs 9.2): problems first, then by name. */
export function problemsFirst<
  T extends { row: Pick<ZfsObject, "path">; status: Status },
>(views: readonly T[]): T[] {
  return [...views].sort(
    (a, b) =>
      RANK[a.status] - RANK[b.status] || naturalCompare(a.row.path, b.row.path),
  );
}

/** What is wrong with a pool that needs the reader. */
export type ProblemWhat =
  | "missingDisk"
  | "failedDisk"
  | "offlineDisk"
  | "short"
  | "rebuilding"
  | "unusable"
  | "suspended"
  | "damaged"
  | "diskErrors"
  | "unread"
  | "unrecognised";

/** Work under way that asks nothing of the reader. */
export type BusyWhat = "check" | "checkPaused" | "copying" | "removing";

export type SummaryFact =
  /** "2 pools." */
  | { kind: "count"; count: number }
  /** "1 of 2 pools needs you." */
  | { kind: "needYou"; count: number; total: number }
  | {
      kind: "problem";
      status: "critical" | "warning" | "unknown";
      pool: string;
      what: ProblemWhat;
      /** How many disks, for the missing, failed and offline ones. */
      disks: number;
      percent: number | null;
    }
  /** "tank is 86% full. ZFS slows down above 80%." */
  | {
      kind: "full";
      status: "warning" | "critical";
      pool: string;
      percent: number;
    }
  | { kind: "busy"; pool: string; what: BusyWhat; percent: number | null }
  /** Problems or work beyond the ones named. */
  | { kind: "more"; count: number; of: "problems" | "busy" }
  /**
   * The pools that are fine: all of them (`others` false) or the rest. `kept` is false when one of
   * them keeps no copy (a stripe, a single disk) or what it can lose is not known.
   */
  | { kind: "fine"; count: number; others: boolean; kept: boolean };

/** At most this many pools are named in each part of the summary; the rest are counted. */
const NAMED = 3;

export interface SummaryInput {
  row: Pick<ZfsObject, "path" | "capacity">;
  state: PoolState;
  report: PoolReport;
}

const percentOf = (state: PoolState): number | null =>
  state.scan?.percent == null ? null : Math.floor(state.scan.percent);

function problemOf(v: SummaryInput): SummaryFact | null {
  const { state } = v;
  const fact = (
    what: ProblemWhat,
    status: "critical" | "warning" | "unknown" = "critical",
    disks = 1,
  ): SummaryFact => ({
    kind: "problem",
    status,
    pool: v.row.path,
    what,
    disks,
    percent: percentOf(state),
  });
  switch (state.kind) {
    case "unread":
      return fact("unread", "unknown");
    case "unrecognised":
      return fact("unrecognised", "unknown");
    case "unusable":
      return fact("unusable");
    case "suspended":
      return fact("suspended");
    case "dataErrors":
      return fact("damaged");
    case "degradedRebuilding":
      return fact("rebuilding");
    case "degraded": {
      const counts = diskCounts(v.report);
      if (counts === null) {
        return fact("short");
      }
      if (counts.missing > 0) {
        return fact("missingDisk", "critical", counts.missing);
      }
      if (counts.failed > 0) {
        return fact("failedDisk", "critical", counts.failed);
      }
      if (counts.offline > 0) {
        return fact("offlineDisk", "critical", counts.offline);
      }
      return fact("short");
    }
    case "diskErrors":
      return fact("diskErrors", "warning");
    default:
      return null;
  }
}

function fullOf(v: SummaryInput): SummaryFact | null {
  const level = fullLevel(v.row.capacity);
  return level === "ok" || v.row.capacity === undefined
    ? null
    : {
        kind: "full",
        status: level,
        pool: v.row.path,
        percent: Math.floor(v.row.capacity),
      };
}

function busyOf(v: SummaryInput): SummaryFact | null {
  const what: BusyWhat | null =
    v.state.kind === "checking"
      ? "check"
      : v.state.kind === "checkPaused"
        ? "checkPaused"
        : v.state.kind === "copying"
          ? "copying"
          : v.state.kind === "removing"
            ? "removing"
            : null;
  return what === null
    ? null
    : { kind: "busy", pool: v.row.path, what, percent: percentOf(v.state) };
}

/** Whether a pool keeps a copy of every file now: what it can lose is known and not none. */
const keeps = (report: PoolReport): boolean => {
  const p = protectionOf(report);
  return p !== null && p.key !== "none" && p.key !== "noMore";
};

/**
 * The summary under the list's title (redesign-zfs 2): the answer first ("2 pools." or "1 of 2 pools
 * needs you."), then each pool that needs the reader, then each pool that is nearly full, then the
 * work under way, then the pools that are fine. A pool needs the reader when its state is Critical or
 * Unknown, a disk reported errors, or it is almost full (95%). A check is work, not a problem. Up to
 * three of each are named.
 */
export function zfsSummary(views: readonly SummaryInput[]): SummaryFact[] {
  const total = views.length;
  if (total === 0) {
    return [];
  }
  const ordered = [...views].sort((a, b) =>
    naturalCompare(a.row.path, b.row.path),
  );
  const problems = ordered
    .map(problemOf)
    .filter((f): f is SummaryFact => f !== null)
    .sort(
      (a, b) =>
        (a.kind === "problem" ? RANK[a.status] : 3) -
        (b.kind === "problem" ? RANK[b.status] : 3),
    );
  const full = ordered
    .map(fullOf)
    .filter((f): f is SummaryFact => f !== null)
    .sort(
      (a, b) =>
        (a.kind === "full" ? RANK[a.status] : 3) -
        (b.kind === "full" ? RANK[b.status] : 3),
    );
  const busy = ordered.map(busyOf).filter((f): f is SummaryFact => f !== null);
  const needYou = ordered.filter(
    (v) => problemOf(v) !== null || fullLevel(v.row.capacity) === "critical",
  ).length;
  const fine = ordered.filter(
    (v) => problemOf(v) === null && fullOf(v) === null && busyOf(v) === null,
  );
  const facts: SummaryFact[] = [
    needYou > 0 && total > 1
      ? { kind: "needYou", count: needYou, total }
      : { kind: "count", count: total },
  ];
  facts.push(...problems.slice(0, NAMED));
  if (problems.length > NAMED) {
    facts.push({
      kind: "more",
      count: problems.length - NAMED,
      of: "problems",
    });
  }
  facts.push(...full.slice(0, NAMED));
  facts.push(...busy.slice(0, NAMED));
  if (busy.length > NAMED) {
    facts.push({ kind: "more", count: busy.length - NAMED, of: "busy" });
  }
  if (fine.length > 0) {
    facts.push({
      kind: "fine",
      count: fine.length,
      others: fine.length < total,
      kept: fine.every((v) => keeps(v.report)),
    });
  }
  return facts;
}

// ---- A pool's page ----------------------------------------------------------------------------

/** The sections' ids, for the jump links. */
export const POOL_SECTIONS = {
  holds: "zfs-holds",
  disks: "zfs-disks",
  check: "zfs-check",
  details: "zfs-details",
  delete: "zfs-delete",
} as const;
