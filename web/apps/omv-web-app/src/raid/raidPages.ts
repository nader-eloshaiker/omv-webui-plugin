// SPDX-License-Identifier: GPL-3.0-or-later
// The pure parts of the RAID list and an array's page (docs/design/redesign-raid.md 1 to 3): an
// array's members as its picture draws them, the list's order (problems first), and the list's summary
// as facts the page puts into words. Nothing here reads or decides a refusal: those stay in
// raidModel.ts.
import type { MdArray } from "@omv-webui/react-api-omv/generated";
import { naturalCompare } from "../format/format.ts";
import type { PictureMember } from "./arrayPicture.ts";
import {
  isBusy,
  keepsCopies,
  LEVEL_KEYS,
  levelKey,
  type ArrayState,
  type KnownLevel,
  type Report,
  type StateStatus,
} from "./raidModel.ts";

/** "/dev/md0" as a person reads it on these pages: "md0". Anything else as received. */
export const shortDevice = (devicefile: string): string =>
  devicefile.replace(/^\/dev\//, "");

/** Whether the kernel is working on it now, so a bar is drawn: not while it only waits to start. */
export const isWorking = (state: Pick<ArrayState, "kind">): boolean =>
  isBusy(state.kind) &&
  state.kind !== "resyncPending" &&
  state.kind !== "resyncDelayed";

/** Whether a level is one these pages draw (its glyph, its picture). */
export const isKnownLevel = (key: string): key is KnownLevel =>
  (LEVEL_KEYS as readonly string[]).includes(key);

/** A drive's kind for the picture, by the member's device file; `disk` when it is not known. */
export type ShapeOf = (device: string) => PictureMember["shape"];

/**
 * The members as the array picture draws them (redesign-raid 1), from mdadm's report: the missing
 * slots first, then the listed disks by name. Null when the report gives no roles: the picture then
 * claims nothing about what each disk is doing.
 */
export function pictureMembers(
  report: Report | null,
  state: Pick<ArrayState, "progress">,
  shapeOf: ShapeOf,
): PictureMember[] | null {
  if (report === null || !report.known) {
    return null;
  }
  const missing = Array.from({ length: report.missing }, (): PictureMember => ({
    id: "",
    role: "missing",
    shape: "disk",
  }));
  const listed = [...report.members]
    .sort((a, b) => naturalCompare(a.device, b.device))
    .map((m): PictureMember => ({
      id: shortDevice(m.device),
      // A role these pages do not name is drawn as a disk in the array; the words say mdadm's own.
      role: m.role === "other" ? "working" : m.role,
      shape: shapeOf(m.device),
      progress:
        m.role === "rebuilding"
          ? Math.floor(state.progress?.percent ?? 0)
          : undefined,
    }));
  return [...missing, ...listed];
}

/**
 * The members after one is taken out (redesign-raid 3.4): a spare simply leaves; a disk of the array
 * leaves an empty slot where it stood.
 */
export function withoutMember(
  members: readonly PictureMember[],
  id: string,
): PictureMember[] {
  const out = members.find((m) => m.id === id);
  if (out === undefined) {
    return [...members];
  }
  if (out.role === "spare") {
    return members.filter((m) => m.id !== id);
  }
  return members.map((m): PictureMember =>
    m.id === id ? { id: "", role: "missing", shape: "disk" } : m,
  );
}

const RANK: Readonly<Record<StateStatus, number>> = {
  critical: 0,
  unknown: 1,
  warning: 2,
  ok: 3,
};

/** The list's order (redesign-raid 2): problems first, then by name. */
export function problemsFirst<
  T extends {
    row: Pick<MdArray, "devicefile">;
    state: Pick<ArrayState, "status">;
  },
>(views: readonly T[]): T[] {
  return [...views].sort(
    (a, b) =>
      RANK[a.state.status] - RANK[b.state.status] ||
      naturalCompare(a.row.devicefile, b.row.devicefile),
  );
}

// ---- The list's summary (2) -----------------------------------------------------------------------

/** What is wrong with an array that needs the reader. */
export type ProblemWhat =
  | "failedDisk"
  | "missingDisk"
  | "short"
  | "rebuilding"
  | "notRunning"
  | "failed"
  | "unread"
  | "unrecognised";

/** Work under way that asks nothing of the reader. */
export type BusyWhat =
  "resync" | "resyncWaiting" | "reshape" | "check" | "repair";

export type SummaryFact =
  /** "2 arrays." */
  | { kind: "count"; count: number }
  /** "1 of 2 arrays needs you." */
  | { kind: "needYou"; count: number; total: number }
  | {
      kind: "problem";
      status: "critical" | "unknown";
      device: string;
      what: ProblemWhat;
      /** How many disks, for failedDisk and missingDisk. */
      disks: number;
      percent: number | null;
    }
  | { kind: "busy"; device: string; what: BusyWhat; percent: number | null }
  /** Problems or work beyond the ones named. */
  | { kind: "more"; count: number; of: "problems" | "busy" }
  /**
   * The arrays that are fine: all of them (`others` false) or the rest. `kept` is false when one of
   * them keeps no copy (a stripe), so nothing claims it is protected.
   */
  | { kind: "fine"; count: number; others: boolean; kept: boolean };

/** At most this many arrays are named in the summary; the rest are counted. */
const NAMED = 3;

export interface SummaryInput {
  row: Pick<MdArray, "devicefile" | "level">;
  state: ArrayState;
  report: Report | null;
}

function problemOf(v: SummaryInput): SummaryFact | null {
  const { state, report } = v;
  const device = shortDevice(v.row.devicefile);
  const percent =
    state.progress === null ? null : Math.floor(state.progress.percent);
  const known = report !== null && report.known ? report : null;
  const fact = (
    what: ProblemWhat,
    disks = 1,
    status: "critical" | "unknown" = "critical",
  ): SummaryFact => ({ kind: "problem", status, device, what, disks, percent });
  switch (state.kind) {
    case "degraded":
      if (known === null) {
        return fact("short");
      }
      if (known.failed > 0) {
        return fact("failedDisk", known.failed);
      }
      return fact(
        "missingDisk",
        known.missing > 0 ? known.missing : Math.max(1, state.short ?? 1),
      );
    case "rebuilding":
      return fact("rebuilding");
    case "inactive":
      return fact("notRunning");
    case "failed":
      return fact("failed");
    case "unread":
      return fact("unread", 1, "unknown");
    case "unrecognised":
      return fact("unrecognised", 1, "unknown");
    default:
      return null;
  }
}

function busyOf(v: SummaryInput): SummaryFact | null {
  const { state } = v;
  const device = shortDevice(v.row.devicefile);
  const percent =
    state.progress === null ? null : Math.floor(state.progress.percent);
  const what: BusyWhat | null =
    state.kind === "resyncing"
      ? "resync"
      : state.kind === "resyncPending" || state.kind === "resyncDelayed"
        ? "resyncWaiting"
        : state.kind === "reshaping"
          ? "reshape"
          : state.kind === "checking"
            ? "check"
            : state.kind === "repairing"
              ? "repair"
              : null;
  return what === null ? null : { kind: "busy", device, what, percent };
}

/**
 * The summary under the list's title (redesign-raid 2): the answer first ("2 arrays." or "1 of 2
 * arrays needs you."), then each array that needs the reader, then the work under way, then the
 * arrays that are fine. Problems are a Critical or Unknown status; synchronising, reshaping and
 * checking are work, not problems. Up to three of each are named.
 */
export function raidSummary(views: readonly SummaryInput[]): SummaryFact[] {
  const total = views.length;
  if (total === 0) {
    return [];
  }
  const ordered = problemsFirst(views);
  const problems = ordered
    .map(problemOf)
    .filter((f): f is SummaryFact => f !== null);
  const busy = ordered.map(busyOf).filter((f): f is SummaryFact => f !== null);
  const fine = ordered.filter(
    (v) => problemOf(v) === null && busyOf(v) === null,
  );
  const facts: SummaryFact[] = [];
  facts.push(
    problems.length > 0 && total > 1
      ? { kind: "needYou", count: problems.length, total }
      : { kind: "count", count: total },
  );
  facts.push(...problems.slice(0, NAMED));
  if (problems.length > NAMED) {
    facts.push({
      kind: "more",
      count: problems.length - NAMED,
      of: "problems",
    });
  }
  facts.push(...busy.slice(0, NAMED));
  if (busy.length > NAMED) {
    facts.push({ kind: "more", count: busy.length - NAMED, of: "busy" });
  }
  if (fine.length > 0) {
    facts.push({
      kind: "fine",
      count: fine.length,
      others: fine.length < total,
      kept: fine.every((v) => keepsCopies(levelKey(v.row.level))),
    });
  }
  return facts;
}
