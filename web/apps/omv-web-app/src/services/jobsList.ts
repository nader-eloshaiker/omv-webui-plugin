// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync jobs list (redesign-services 7): each job as the list shows it, the summary's facts, the
// quick filters, the search, and the groups by where the copies go. Pure, so every rule is tested by
// itself; the page turns the results into words.
import type {
  ConfiguredFilesystem,
  RsyncJobRow,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";
import {
  deletionOf,
  remoteWords,
  rowSides,
  trialOnly,
  unreachableFolders,
  type Deletion,
  type JobSides,
  type Side,
} from "./jobModel.ts";

/** A job as the list shows it. */
export interface JobItem {
  row: RsyncJobRow;
  /** Its name in words (services 0.2): the note, or "{{src}} to {{dest}}". */
  name: string;
  /** Its two sides, or null for a combination of type and mode this interface does not know. */
  sides: (JobSides & { fromName: string; toName: string }) | null;
  /** The short name of each side, for the picture: the folder's name, or the other computer's host. */
  fromShort: string;
  toShort: string;
  deletion: Deletion;
  trial: boolean;
  /** It runs on its schedule (`enable`); otherwise only when started here (services 0.7). */
  scheduled: boolean;
  /**
   * The job's shared folders that cannot be reached now (services 7.1), by UUID; undefined while the
   * folder or file system list has not arrived.
   */
  unreachable: readonly string[] | undefined;
}

/** The short name of a side: a folder's listed name (or the list row's), or the other computer's host. */
export function sideShort(
  side: Side,
  stored: string,
  folders: readonly SharedFolder[] | undefined,
): string {
  if (side.kind === "folder") {
    return folders?.find((f) => f.uuid === side.uuid)?.name ?? stored;
  }
  return remoteWords(side.uri)?.host ?? stored;
}

/** Each listed job, joined with the folders and file systems the page has read. */
export function jobItems(
  rows: readonly RsyncJobRow[],
  nameOf: (row: RsyncJobRow) => string,
  folders: readonly SharedFolder[] | undefined,
  fileSystems: readonly ConfiguredFilesystem[] | undefined,
): JobItem[] {
  return rows.map((row) => {
    const sides = rowSides(row);
    return {
      row,
      name: nameOf(row),
      sides,
      fromShort:
        sides === null
          ? row.srcname
          : sideShort(sides.from, row.srcname, folders),
      toShort:
        sides === null
          ? row.destname
          : sideShort(sides.to, row.destname, folders),
      deletion: deletionOf(row),
      trial: trialOnly(row),
      scheduled: row.enable,
      unreachable:
        sides === null ? [] : unreachableFolders(sides, folders, fileSystems),
    };
  });
}

// ---- The summary -----------------------------------------------------------------------------------

export interface JobsSummary {
  count: number;
  scheduled: number;
  /** Only when started here. */
  manual: number;
  /**
   * Jobs that delete files at their destination, by their own option or their extra options. A
   * trial-only job is not here: it deletes nothing yet, and the trial line names it.
   */
  deleting: JobItem[];
  trial: JobItem[];
  /** Jobs that cannot run because a shared folder of theirs cannot be reached, with the first one. */
  unreachable: { item: JobItem; folder: string }[];
}

export function jobsSummary(items: readonly JobItem[]): JobsSummary {
  const byName = [...items].sort(compareByName);
  return {
    count: items.length,
    scheduled: items.filter((i) => i.scheduled).length,
    manual: items.filter((i) => !i.scheduled).length,
    deleting: byName.filter((i) => i.deletion !== "no" && !i.trial),
    trial: byName.filter((i) => i.trial),
    unreachable: byName.flatMap((item) => {
      const folder = item.unreachable?.[0];
      return folder === undefined ? [] : [{ item, folder }];
    }),
  };
}

/** How the summary says when the jobs run: all one way, or both counts. */
export type ScheduleSplit =
  | { kind: "allScheduled"; count: number }
  | { kind: "allManual"; count: number }
  | { kind: "both"; scheduled: number; manual: number };

export function scheduleSplit(
  summary: Pick<JobsSummary, "count" | "scheduled" | "manual">,
): ScheduleSplit {
  if (summary.manual === 0) {
    return { kind: "allScheduled", count: summary.count };
  }
  if (summary.scheduled === 0) {
    return { kind: "allManual", count: summary.count };
  }
  return {
    kind: "both",
    scheduled: summary.scheduled,
    manual: summary.manual,
  };
}

// ---- Filters and search ----------------------------------------------------------------------------

export type JobsFilter = "all" | "schedule" | "deletes" | "trial";

/** What the reader chose to see: the search and the quick filter. */
export interface JobsView {
  search: string;
  filter: JobsFilter;
}

export const INITIAL_JOBS_VIEW: JobsView = { search: "", filter: "all" };

export function matchesFilter(item: JobItem, filter: JobsFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "schedule":
      return item.scheduled;
    case "deletes":
      return item.deletion !== "no";
    case "trial":
      return item.trial;
  }
}

export function filterCounts(
  items: readonly JobItem[],
): Record<JobsFilter, number> {
  return {
    all: items.length,
    schedule: items.filter((i) => matchesFilter(i, "schedule")).length,
    deletes: items.filter((i) => matchesFilter(i, "deletes")).length,
    trial: items.filter((i) => matchesFilter(i, "trial")).length,
  };
}

/** Names, folders and computers (redesign-services 7), ignoring case. */
export function matchesSearch(item: JobItem, search: string): boolean {
  const q = search.trim().toLocaleLowerCase();
  if (q === "") {
    return true;
  }
  const words = [
    item.name,
    item.fromShort,
    item.toShort,
    item.row.srcname,
    item.row.destname,
  ];
  return words.some((w) => w.toLocaleLowerCase().includes(q));
}

// ---- Groups -------------------------------------------------------------------------------------------

/** Where the copies go: to another computer, within this NAS, from another computer. */
export type JobsGroupKey = "to" | "within" | "from" | "other";

const GROUP_ORDER: readonly JobsGroupKey[] = ["to", "within", "from", "other"];

export function groupOf(item: JobItem): JobsGroupKey {
  switch (item.sides?.direction) {
    case "push":
      return "to";
    case "local":
      return "within";
    case "pull":
      return "from";
    case undefined:
      return "other";
  }
}

const compareByName = (a: JobItem, b: JobItem) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** The groups that have jobs, in order, each by name. */
export function jobGroups(
  items: readonly JobItem[],
): { key: JobsGroupKey; items: JobItem[] }[] {
  return GROUP_ORDER.map((key) => ({
    key,
    items: items.filter((i) => groupOf(i) === key).sort(compareByName),
  })).filter((g) => g.items.length > 0);
}
