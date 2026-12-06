// SPDX-License-Identifier: GPL-3.0-or-later
// The Shared folders list (redesign-shares 2; phase 5 shares design 1): what each row says, in which
// order, and what the summary answers. The page reads every folder once (the whole-list read every
// shares page shares), so the quick filters, the problems-first order, the grouping by storage and the
// pages of 25 are worked out here, in the browser, and a search looks only at what the table shows.
// Pure, so every rule is tested by itself.
import type {
  ConfiguredFilesystem,
  GetListRequest,
  NfsShare,
  SharedFolder,
  SmbShareRow,
} from "@omv-webui/react-api-omv/generated";
import { fsState } from "../filesystems/fsModel.ts";
import { openersOf, type PeopleIndex } from "./accessModel.ts";
import { guestMode, shareOf, type Read } from "./smbModel.ts";

/**
 * Every folder: the read every shares page shares (phase 5 shares design 2.1). All five paging fields
 * are sent, `limit` null for the whole list (design 11.2).
 */
export const ALL_ROWS: GetListRequest = {
  start: 0,
  limit: null,
  sortfield: null,
  sortdir: null,
  search: null,
};

// ---- A folder's own status (phase 3 design 4.3) ----------------------------------------------------

export type KnownProblem = "ENOENT" | "ENOTDIR" | "ENOENT_DB_MNTENT";

/**
 * How a folder's status reads (design 4.3): OK; Critical with its reason for the three failures OMV
 * reports; Unknown with the code itself for anything a later OMV may add.
 */
export function statusView(
  status: string,
):
  | { pill: "ok" }
  | { pill: "critical"; reason: KnownProblem }
  | { pill: "unknown"; code: string } {
  switch (status) {
    case "OK":
      return { pill: "ok" };
    case "ENOENT":
    case "ENOTDIR":
    case "ENOENT_DB_MNTENT":
      return { pill: "critical", reason: status };
    default:
      return { pill: "unknown", code: status };
  }
}

// ---- The row's status: the worse of the folder's and its file system's (0.3) ----------------------

/** Why a row is not OK, in the words of the Status column and the summary. */
export type ListReason =
  /** Its file system is set up but not mounted: "Its drive is not mounted". */
  | "fsNotMounted"
  /** Its file system's disk is gone: "Its drive is missing". */
  | "fsMissing"
  /** OMV no longer has its file system (ENOENT_DB_MNTENT). */
  | "fsGone"
  /** Its folder is not on the drive (ENOENT on a mounted file system). */
  | "noFolder"
  /** Its path leads to a file (ENOTDIR). */
  | "notDir";

export type ListState =
  | { status: "ok" }
  | { status: "critical"; reason: ListReason }
  | { status: "unknown"; code: string };

/**
 * A row's status (0.3): the worse of the folder's own and its file system's. OMV reads ENOENT for a
 * folder whose file system is not mounted (test VM), so the file system's state, when it is not OK,
 * names the cause; a code this interface does not know stays Unknown with the code.
 */
export function listState(
  folder: Pick<SharedFolder, "status">,
  fs: ConfiguredFilesystem | undefined,
  pending: readonly string[] = [],
): ListState {
  const own = statusView(folder.status);
  if (own.pill === "critical" && own.reason === "ENOENT_DB_MNTENT") {
    return { status: "critical", reason: "fsGone" };
  }
  if (fs !== undefined) {
    const state = fsState(fs, pending);
    if (state === "missing") {
      return { status: "critical", reason: "fsMissing" };
    }
    if (state !== "ok") {
      return { status: "critical", reason: "fsNotMounted" };
    }
  }
  if (own.pill === "ok") {
    return { status: "ok" };
  }
  if (own.pill === "unknown") {
    return { status: "unknown", code: own.code };
  }
  return {
    status: "critical",
    reason: own.reason === "ENOTDIR" ? "notDir" : "noFolder",
  };
}

// ---- How computers reach it (2, "Reached by") -------------------------------------------------------

export interface Reach {
  /**
   * Windows and Mac: `on` when its share is on and SMB is on (or not known to be off); `nasOff` when
   * the share is set up and SMB is off for the NAS; `folderOff` when the share is turned off for this
   * folder (in the classic interface); `none` when it has no share.
   */
  smb: "loading" | "unknown" | "none" | "on" | "nasOff" | "folderOff";
  /** Guest access is on for its share. */
  guests: boolean;
  /** Linux and media players: whether it has an NFS entry. */
  linux: "loading" | "unknown" | "no" | "yes";
}

export function reachOf(
  folderUuid: string,
  shares: Read<readonly SmbShareRow[]>,
  nfs: Read<readonly Pick<NfsShare, "sharedfolderref">[]>,
  smbOn: boolean | undefined,
): Reach {
  let smb: Reach["smb"];
  let guests = false;
  if (shares.failed) {
    smb = "unknown";
  } else if (shares.data === undefined) {
    smb = "loading";
  } else {
    const share = shareOf(shares.data, folderUuid);
    if (share === undefined) {
      smb = "none";
    } else {
      guests = guestMode(share.guest) !== "no";
      smb = !share.enable ? "folderOff" : smbOn === false ? "nasOff" : "on";
    }
  }
  let linux: Reach["linux"];
  if (nfs.failed) {
    linux = "unknown";
  } else if (nfs.data === undefined) {
    linux = "loading";
  } else {
    linux = nfs.data.some((s) => s.sharedfolderref === folderUuid)
      ? "yes"
      : "no";
  }
  return { smb, guests, linux };
}

const SMB_SET_UP = new Set<Reach["smb"]>(["on", "nasOff", "folderOff"]);

/** Whether any computer is set up to reach it; undefined while a read is missing. */
export function isShared(reach: Reach): boolean | undefined {
  if (SMB_SET_UP.has(reach.smb) || reach.linux === "yes") {
    return true;
  }
  if (reach.smb === "none" && reach.linux === "no") {
    return false;
  }
  return undefined;
}

// ---- Who can open it (7.2) -------------------------------------------------------------------------

export type WhoCanOpen =
  | { kind: "loading" }
  | { kind: "unknown" }
  /** Guest access is on and the share is on: "Anyone on your network". */
  | { kind: "network" }
  /** Every person listed can open it: "Everyone". */
  | { kind: "everyone" }
  | { kind: "people"; count: number }
  /** "Nobody yet". */
  | { kind: "nobody" };

/**
 * The words of "Who can open it", from the folder's stored access (ShareMgmt.getList's `privileges`)
 * and the people and groups OMV lists. Guest access on a working share lets anyone in, so that is
 * said first; otherwise it is how many people its access lets in.
 */
export function whoCanOpen(
  folder: Pick<SharedFolder, "privileges">,
  reach: Reach,
  people: PeopleIndex | "loading" | "failed",
): WhoCanOpen {
  if (reach.smb === "on" && reach.guests) {
    return { kind: "network" };
  }
  if (people === "loading") {
    return { kind: "loading" };
  }
  if (people === "failed") {
    return { kind: "unknown" };
  }
  const { count, of } = openersOf(folder.privileges, people);
  if (count === 0) {
    return { kind: "nobody" };
  }
  return count === of ? { kind: "everyone" } : { kind: "people", count };
}

// ---- The rows --------------------------------------------------------------------------------------

export interface FolderItem {
  folder: SharedFolder;
  /** Its file system's FileSystemMgmt.getList row, when it was read and found. */
  fs: ConfiguredFilesystem | undefined;
  state: ListState;
  reach: Reach;
  who: WhoCanOpen;
  /** What the group and the search know its storage by: its file system's words, else its device. */
  storage: { key: string; name: string };
}

export type QuickFilter = "all" | "unreachable" | "shared" | "notShared";
export const QUICK_FILTERS = [
  "all",
  "unreachable",
  "shared",
  "notShared",
] as const satisfies readonly QuickFilter[];

export function matchesFilter(item: FolderItem, filter: QuickFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "unreachable":
      return item.state.status !== "ok";
    case "shared":
      return isShared(item.reach) === true;
    case "notShared":
      return isShared(item.reach) === false;
  }
}

/** Each quick filter's count over every folder, whatever the search. */
export function filterCounts(
  items: readonly FolderItem[],
): Record<QuickFilter, number> {
  const counts = { all: 0, unreachable: 0, shared: 0, notShared: 0 };
  for (const item of items) {
    for (const filter of QUICK_FILTERS) {
      if (matchesFilter(item, filter)) {
        counts[filter] += 1;
      }
    }
  }
  return counts;
}

/** The search looks at what the table shows: the name, the description and the storage's name. */
export function matchesSearch(item: FolderItem, search: string): boolean {
  const words = search.trim().toLocaleLowerCase();
  if (words === "") {
    return true;
  }
  return [item.folder.name, item.folder.comment, item.storage.name].some(
    (text) => text.toLocaleLowerCase().includes(words),
  );
}

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});
const byName = (a: string, b: string) =>
  collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

const RANK: Record<ListState["status"], number> = {
  critical: 0,
  unknown: 1,
  ok: 2,
};

/** Problems first (Critical, then Unknown), then by name. */
export function problemsFirst(items: readonly FolderItem[]): FolderItem[] {
  return [...items].sort(
    (a, b) =>
      RANK[a.state.status] - RANK[b.state.status] ||
      byName(a.folder.name, b.folder.name),
  );
}

export interface FolderGroup {
  key: string;
  name: string;
  /** The file system, when one was read for it. */
  fs: ConfiguredFilesystem | undefined;
  /** How many folders the storage holds among those shown by the filter and the search. */
  count: number;
  items: FolderItem[];
}

/**
 * The rows in the order they are shown: grouped by storage when two or more are shown, the group
 * with the worst folder first and then by the storage's name; problems first and then by name within
 * each. With one storage, one group with no heading (`grouped` false).
 */
export function orderRows(items: readonly FolderItem[]): {
  grouped: boolean;
  groups: FolderGroup[];
} {
  const sorted = problemsFirst(items);
  const groups = new Map<string, FolderGroup>();
  for (const item of sorted) {
    const group = groups.get(item.storage.key);
    if (group === undefined) {
      groups.set(item.storage.key, {
        key: item.storage.key,
        name: item.storage.name,
        fs: item.fs,
        count: 1,
        items: [item],
      });
    } else {
      group.count += 1;
      group.items.push(item);
    }
  }
  const rank = (g: FolderGroup) =>
    Math.min(...g.items.map((i) => RANK[i.state.status]));
  const list = [...groups.values()].sort(
    (a, b) => rank(a) - rank(b) || byName(a.name, b.name),
  );
  return { grouped: list.length >= 2, groups: list };
}

// ---- Pages -----------------------------------------------------------------------------------------

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const PAGE_SIZE = 25;

export const pageCount = (total: number, pageSize: number): number =>
  Math.max(1, Math.ceil(total / pageSize));

/**
 * The page to show for a total: the same one, or the last that exists when the list shrank below it
 * (folders deleted elsewhere while this page was open, or a filter that shows fewer).
 */
export function clampPage(
  page: number,
  total: number,
  pageSize: number,
): number {
  return Math.max(0, Math.min(page, pageCount(total, pageSize) - 1));
}

/** The rows shown, counted from 1: "1–25 of 132". */
export function rangeOf(
  page: number,
  pageSize: number,
  total: number,
): { from: number; to: number; total: number } {
  if (total === 0) {
    return { from: 0, to: 0, total };
  }
  const from = page * pageSize + 1;
  return { from, to: Math.min(total, from + pageSize - 1), total };
}

/**
 * One page of the ordered rows, its groups cut to the rows on the page; a group that runs onto the
 * next page has its heading there too, with its whole count.
 */
export function pageOfGroups(
  groups: readonly FolderGroup[],
  page: number,
  pageSize: number,
): FolderGroup[] {
  const start = page * pageSize;
  const end = start + pageSize;
  const shown: FolderGroup[] = [];
  let at = 0;
  for (const group of groups) {
    const from = Math.max(start, at);
    const to = Math.min(end, at + group.items.length);
    if (from < to) {
      shown.push({ ...group, items: group.items.slice(from - at, to - at) });
    }
    at += group.items.length;
  }
  return shown;
}

// ---- The summary (2) -------------------------------------------------------------------------------

export type SummaryFact =
  /** "4 shared folders." */
  | { kind: "count"; count: number }
  /** "1 of 4 shared folders cannot be reached." */
  | { kind: "cannot"; count: number; total: number }
  /** "Films: its drive Media drive is not mounted." when exactly one cannot be reached. */
  | { kind: "why"; item: FolderItem }
  /** "3 are shared with Windows and Mac computers, 1 is not shared." */
  | { kind: "sharing"; smb: number; linux: number; notShared: number };

/**
 * The summary under the title (2): the answer first. Whether any folder cannot be reached, and when
 * one, which and why; otherwise how many there are. Then how they are shared, once every folder's
 * sharing is known. Nothing for no folder: the empty state says it.
 */
export function listSummary(items: readonly FolderItem[]): SummaryFact[] {
  if (items.length === 0) {
    return [];
  }
  const facts: SummaryFact[] = [];
  const problems = items.filter((i) => i.state.status !== "ok");
  const [only] = problems;
  if (problems.length === 0) {
    facts.push({ kind: "count", count: items.length });
  } else {
    facts.push({
      kind: "cannot",
      count: problems.length,
      total: items.length,
    });
    if (problems.length === 1 && only !== undefined) {
      facts.push({ kind: "why", item: only });
    }
  }
  const known = items.every((i) => isShared(i.reach) !== undefined);
  if (known) {
    const smb = items.filter((i) => SMB_SET_UP.has(i.reach.smb)).length;
    const linux = items.filter((i) => i.reach.linux === "yes").length;
    const notShared = items.filter((i) => isShared(i.reach) === false).length;
    facts.push({ kind: "sharing", smb, linux, notShared });
  }
  return facts;
}

// ---- The table's state (in memory for the session, tableStore.ts) -----------------------------------

export interface TableState {
  /** The page shown, counted from 0. */
  page: number;
  pageSize: number;
  filter: QuickFilter;
  search: string;
  /** "Technical columns": Folder on the drive and Full path. */
  technical: boolean;
}

export const INITIAL_TABLE_STATE: TableState = {
  page: 0,
  pageSize: PAGE_SIZE,
  filter: "all",
  search: "",
  technical: false,
};

/** A long path cut in its middle, so its start and its folder stay: "/srv/dev-di…/Photos/". */
export function middleTruncate(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) {
    return text;
  }
  const keep = max - 1;
  const head = Math.ceil(keep / 2);
  const tail = keep - head;
  return `${chars.slice(0, head).join("")}…${chars.slice(chars.length - tail).join("")}`;
}
