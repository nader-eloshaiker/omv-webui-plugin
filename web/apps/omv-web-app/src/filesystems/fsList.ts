// SPDX-License-Identifier: GPL-3.0-or-later
// The File systems list's rules (redesign-add-storage 2, rethink 4.9): one table in two groups,
// Mounted (the system drive and every file system OMV has set up) and Found on the disks, not mounted;
// each row's one status, from the worse of its state and how full it is; the order, status first and
// then the fullest; and the summary under the title as facts, worst first, which the page puts in
// words. Pure, so each rule is tested by itself.
import type {
  ConfiguredFilesystem,
  DetectedFilesystem,
  MountedFilesystem,
} from "@atrium-ui/react-api-omv/generated";
import { fileSystemState, type FsState } from "../dashboard/dashboard.ts";
import {
  fsState,
  fsUsage,
  type FsMountState,
  type FsUsage,
} from "./fsModel.ts";

/** How a row's status is drawn: a health status, a pending mount, or one being created. */
export type ListStatus =
  "ok" | "warning" | "critical" | "unknown" | "pending" | "running";

/** The status's word: the status's own, or a word of the list's ("Missing", "Not mounted"). */
export type ListWord =
  | "ok"
  | "warning"
  | "critical"
  | "unknown"
  | "missing"
  | "notMounted"
  | "pending"
  | "running";

/** Why a row is not OK: under the status word when wide, a line of its own when stacked. */
export type ListReason =
  | "missing"
  | "notMounted"
  | "setUpPending"
  | "creating"
  | "full"
  | "pastLevel"
  | "unread";

export interface RowState {
  status: ListStatus;
  word: ListWord;
  reason: ListReason | null;
}

/** How full it is, as a row's state: the dashboard's rule (its 1.2.3). */
export function usageState(usage: FsState | FsUsage): RowState {
  switch (usage) {
    case "critical":
      return { status: "critical", word: "critical", reason: "full" };
    case "warning":
      return { status: "warning", word: "warning", reason: "pastLevel" };
    case "unknown":
      return { status: "unknown", word: "unknown", reason: "unread" };
    default:
      return { status: "ok", word: "ok", reason: null };
  }
}

/**
 * A set-up file system's state: its own state first (being created, a mount not applied, missing,
 * not mounted), then how full it is. A pending mount and one being created are not problems: the
 * band and the task say those.
 */
export function configuredState(state: FsMountState, usage: FsUsage): RowState {
  switch (state) {
    case "creating":
      return { status: "running", word: "running", reason: "creating" };
    case "setUpPending":
      return { status: "pending", word: "pending", reason: "setUpPending" };
    case "missing":
      return { status: "critical", word: "missing", reason: "missing" };
    case "notMounted":
      return { status: "critical", word: "notMounted", reason: "notMounted" };
    case "ok":
      return usageState(usage);
  }
}

/** A file system found on a disk and not set up: Unknown, "Not mounted" (2). */
export const FOUND_STATE: RowState = {
  status: "unknown",
  word: "notMounted",
  reason: null,
};

const RANK: Record<ListStatus, number> = {
  critical: 0,
  warning: 1,
  unknown: 2,
  pending: 3,
  running: 4,
  ok: 5,
};

/** Status first, then the fullest (2); a row with no reading after those with one. Stable. */
export function byStatusThenFullest<
  T extends { state: RowState; percent: number | null },
>(rows: readonly T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      RANK[a.state.status] - RANK[b.state.status] ||
      (b.percent ?? -1) - (a.percent ?? -1),
  );
}

// ---- The rows ------------------------------------------------------------------------------------

interface Facts {
  key: string;
  state: RowState;
  /** How full it is in percent, or null when there is no reading to show. */
  percent: number | null;
  /** The warning level in percent; 0 never warns. */
  level: number;
}

export type MountedItem =
  | (Facts & { kind: "system"; fs: MountedFilesystem; usage: FsState })
  | (Facts & {
      kind: "configured";
      fs: ConfiguredFilesystem;
      mount: FsMountState;
      usage: FsUsage;
    });

export type FoundItem = Facts & { kind: "found"; fs: DetectedFilesystem };

const readable = (usage: FsState | FsUsage) =>
  usage !== "none" && usage !== "unknown";

/** The Mounted group: the system drive (as the dashboard reads it) and getList's other rows, sorted. */
export function mountedItems(
  system: MountedFilesystem | undefined,
  rows: readonly ConfiguredFilesystem[],
  pending: readonly string[],
): MountedItem[] {
  const items: MountedItem[] = [];
  if (system !== undefined) {
    const usage = fileSystemState(system);
    items.push({
      kind: "system",
      key: "system",
      fs: system,
      usage,
      state: usageState(usage),
      percent: readable(usage) ? system.percentage : null,
      level: system.usagewarnthreshold,
    });
  }
  for (const fs of rows) {
    const mount = fsState(fs, pending);
    const usage = fsUsage(fs);
    items.push({
      kind: "configured",
      key: `${fs.uuid ?? ""}:${fs.devicefile}:${fs.mountpoint}:${fs.parentdevicefile}`,
      fs,
      mount,
      usage,
      state: configuredState(mount, usage),
      percent: readable(usage) ? fs.percentage : null,
      level: fs.usagewarnthreshold ?? 0,
    });
  }
  return byStatusThenFullest(items);
}

/** The Found group: what is on the disks and not set up. All alike, so in the server's order. */
export function foundItems(found: readonly DetectedFilesystem[]): FoundItem[] {
  return found.map((fs) => ({
    kind: "found",
    key: `${fs.uuid ?? ""}:${fs.devicefile}`,
    fs,
    state: FOUND_STATE,
    percent: null,
    level: 0,
  }));
}

// ---- The summary (2) -----------------------------------------------------------------------------

/** The problems the summary names, worst first. */
export type SummaryProblem =
  "missing" | "notMounted" | "full" | "pastLevel" | "unread";

const PROBLEMS: readonly SummaryProblem[] = [
  "missing",
  "notMounted",
  "full",
  "pastLevel",
  "unread",
];

export type SummaryFact =
  /** "2 file systems." */
  | { kind: "count"; count: number }
  /** Nothing is set up besides the system drive. */
  | { kind: "onlySystem" }
  /** One file system with a problem, by name. */
  | {
      kind: "one";
      problem: SummaryProblem;
      status: "critical" | "warning" | "unknown";
      item: MountedItem;
    }
  /** Several with the same problem, counted. */
  | {
      kind: "several";
      problem: SummaryProblem;
      status: "critical" | "warning" | "unknown";
      count: number;
    }
  /** "The fullest is 10% full.", when nothing is full or past its level. */
  | { kind: "fullest"; percent: number }
  /** "2 more were found on the disks and are not mounted." */
  | { kind: "found"; count: number };

const STATUS_OF: Record<SummaryProblem, "critical" | "warning" | "unknown"> = {
  missing: "critical",
  notMounted: "critical",
  full: "critical",
  pastLevel: "warning",
  unread: "unknown",
};

/**
 * What the summary says (2): how many are mounted, what is wrong worst first (one by name, several
 * counted), how full the fullest is, and how many more were found. `found` is undefined while it is
 * read or when it could not be.
 */
export function listSummary(
  mounted: readonly MountedItem[],
  found: number | undefined,
): SummaryFact[] {
  const facts: SummaryFact[] = [];
  const storage = mounted.filter((item) => item.kind !== "system");
  if (storage.length > 0) {
    facts.push({ kind: "count", count: mounted.length });
  } else if (mounted.length > 0) {
    facts.push({ kind: "onlySystem" });
  }
  for (const problem of PROBLEMS) {
    const items = mounted.filter((item) => item.state.reason === problem);
    const [first] = items;
    if (first === undefined) {
      continue;
    }
    facts.push(
      items.length === 1
        ? { kind: "one", problem, status: STATUS_OF[problem], item: first }
        : {
            kind: "several",
            problem,
            status: STATUS_OF[problem],
            count: items.length,
          },
    );
  }
  const filling = mounted.some(
    (item) => item.state.reason === "full" || item.state.reason === "pastLevel",
  );
  const percents = mounted
    .map((item) => item.percent)
    .filter((p): p is number => p !== null);
  if (!filling && storage.length > 0 && percents.length > 0) {
    facts.push({ kind: "fullest", percent: Math.max(...percents) });
  }
  if (found !== undefined && found > 0) {
    facts.push({ kind: "found", count: found });
  }
  return facts;
}
