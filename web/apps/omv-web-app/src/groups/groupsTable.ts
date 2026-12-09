// SPDX-License-Identifier: GPL-3.0-or-later
// The Groups list (redesign-users 5; phase 5 users design 8): the whole getGroupList read joined with
// the shared folders' stored entries (ShareMgmt.getList), with no read per group (redesign-users 9,
// point 3), then searched (name, description, member names), filtered by the quick filters, sorted by
// name and paged in the browser (D2); and the summary line's facts. Pure, so every rule is tested by
// itself.
import type {
  SharedFolder,
  UserGroup,
} from "@atrium-ui/react-api-omv/generated";
import { accessOf, entriesOf } from "../sharedFolders/accessModel.ts";

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export const naturalCompare = (a: string, b: string): number =>
  collator.compare(a, b);

/** A folder the group's own entry opens, at its level. */
export interface GroupOpens {
  name: string;
  level: "rw" | "ro";
}

export interface GroupItem {
  name: string;
  comment: string;
  /** Its members, in natural order. */
  members: string[];
  /** The folders its own entries open, in natural order; or why that is not known. */
  opens: GroupOpens[] | "loading" | "unknown";
}

/** The folders whose stored list gives the group Read and write or Read only (never Blocked). */
export function folderOpensOfGroup(
  name: string,
  folders: readonly Pick<SharedFolder, "name" | "privileges">[],
): GroupOpens[] {
  return folders
    .flatMap((folder) => {
      const entry = entriesOf(folder.privileges).find(
        (e) => e.type === "group" && e.name === name,
      );
      const access = entry === undefined ? "none" : accessOf(entry.perms);
      return access === "rw" || access === "ro"
        ? [{ name: folder.name, level: access }]
        : [];
    })
    .sort((a, b) => naturalCompare(a.name, b.name));
}

/** The rows, by name. */
export function groupItems(
  groups: readonly UserGroup[],
  folders: readonly SharedFolder[] | "loading" | "unknown",
): GroupItem[] {
  return [...groups]
    .sort((a, b) => naturalCompare(a.name, b.name))
    .map((g) => ({
      name: g.name,
      comment: g.comment ?? "",
      members: [...(g.members ?? [])].sort(naturalCompare),
      opens:
        typeof folders === "string"
          ? folders
          : folderOpensOfGroup(g.name, folders),
    }));
}

/** Matches the name, the description or a member's name, ignoring case. */
export function matchesSearch(item: GroupItem, search: string): boolean {
  const q = search.trim().toLocaleLowerCase();
  if (q === "") {
    return true;
  }
  return (
    item.name.toLocaleLowerCase().includes(q) ||
    item.comment.toLocaleLowerCase().includes(q) ||
    item.members.some((m) => m.toLocaleLowerCase().includes(q))
  );
}

/** The quick filters (5). */
export type GroupsFilter = "all" | "opensNothing" | "nobody";
export const GROUPS_FILTERS = [
  "all",
  "opensNothing",
  "nobody",
] as const satisfies readonly GroupsFilter[];

/** The list's view: the page's, in memory only, never in the address (UI-4) or storage (UI-13). */
export interface GroupsView {
  search: string;
  filter: GroupsFilter;
  page: number;
  pageSize: number;
}

export const INITIAL_GROUPS_VIEW: GroupsView = {
  search: "",
  filter: "all",
  page: 0,
  pageSize: 50,
};

/** Whether its entries open nothing: only once the folders are known. */
export const groupOpensNothing = (item: GroupItem): boolean =>
  Array.isArray(item.opens) && item.opens.length === 0;

export function matchesFilter(item: GroupItem, filter: GroupsFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "opensNothing":
      return groupOpensNothing(item);
    case "nobody":
      return item.members.length === 0;
  }
}

/** Each quick filter's count over every group, whatever the search. */
export function filterCounts(
  items: readonly GroupItem[],
): Record<GroupsFilter, number> {
  const counts = { all: 0, opensNothing: 0, nobody: 0 };
  for (const item of items) {
    for (const filter of GROUPS_FILTERS) {
      if (matchesFilter(item, filter)) {
        counts[filter] += 1;
      }
    }
  }
  return counts;
}

/** The summary line's facts (5). */
export interface GroupsSummary {
  count: number;
  /** Different people in any group. */
  people: number;
  /** Groups that open no shared folder; null while not known. */
  opensNothing: number | null;
}

export function groupsSummary(items: readonly GroupItem[]): GroupsSummary {
  const known = items.every((i) => Array.isArray(i.opens));
  return {
    count: items.length,
    people: new Set(items.flatMap((i) => i.members)).size,
    opensNothing: known ? items.filter(groupOpensNothing).length : null,
  };
}

export const GROUP_PAGE_SIZES = [25, 50, 100] as const;
export const GROUP_PAGE_SIZE = 50;

/** The rows of one page, the page clamped to the last that exists. */
export function pageOfGroups<T>(
  rows: readonly T[],
  page: number,
  size: number,
): { rows: T[]; page: number; pageCount: number; from: number; to: number } {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const shown = Math.min(Math.max(0, page), pageCount - 1);
  const start = shown * size;
  const slice = rows.slice(start, start + size);
  return {
    rows: slice,
    page: shown,
    pageCount,
    from: slice.length === 0 ? 0 : start + 1,
    to: start + slice.length,
  };
}

/** At most `max` names, and how many more (design 0.2, 8.2). */
export function namesUpTo(
  names: readonly string[],
  max: number,
): { shown: string[]; more: number } {
  return {
    shown: names.slice(0, max),
    more: Math.max(0, names.length - max),
  };
}
