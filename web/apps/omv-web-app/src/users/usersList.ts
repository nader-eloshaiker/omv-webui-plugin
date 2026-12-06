// SPDX-License-Identifier: GPL-3.0-or-later
// The Users list (redesign-users 2; phase 5 users design 1): read whole (OMV builds every row on every
// call, D2), then each person joined with their groups and what they can open, searched, filtered by
// the quick filters, grouped into Administrators and People, sorted by name in each, and paged in the
// browser; and the summary line's facts. Pure, so every rule is tested by itself.
import type {
  UserAccount,
  UserGroup,
} from "@omv-webui/react-api-omv/generated";
import {
  isAdministrator,
  omvGroupsOf,
  otherSystemGroups,
  sshAllowed,
} from "./userModel.ts";

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});
/** Natural order of name; names equal but for case keep a fixed order. */
export const byName = (a: string, b: string): number =>
  collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

/** Above this many rows the list pages; the page size it opens with (1.2). */
export const USERS_PAGE_SIZE = 50;
export const USERS_PAGE_SIZES = [25, 50, 100] as const;

/** The warned system groups a person is in (0.5), by name: the ones that amount to control of the NAS. */
export const warnedGroupsOf = (
  user: Pick<UserAccount, "groups">,
  omvGroups: readonly Pick<UserGroup, "name">[],
): string[] =>
  otherSystemGroups(user, omvGroups)
    .filter((g) => g.warned)
    .map((g) => g.name);

/** What a person can open: folder names, or why that is not known yet. */
export type CanOpen = readonly string[] | "loading" | "unknown";

/** One row of the list. */
export interface PersonItem {
  user: UserAccount;
  admin: boolean;
  ssh: boolean;
  /** The OMV groups they are in, in natural order; null while the groups are not known. */
  groups: string[] | null;
  /** The warned system groups they are in (0.5), in natural order. */
  warned: string[];
  canOpen: CanOpen;
}

/**
 * The rows, by name. `groups` undefined: not read (yet); then no OMV group is named, and system
 * groups are told apart from OMV groups only by the managed and warned names. `opens` is
 * foldersEachCanOpen's map, or why it is not there.
 */
export function personItems(
  users: readonly UserAccount[],
  groups: readonly Pick<UserGroup, "name" | "members">[] | undefined,
  opens: ReadonlyMap<string, readonly string[]> | "loading" | "unknown",
): PersonItem[] {
  const omvGroups = groups ?? [];
  return [...users]
    .sort((a, b) => byName(a.name, b.name))
    .map((user) => ({
      user,
      admin: isAdministrator(user),
      ssh: sshAllowed(user),
      groups:
        groups === undefined ? null : omvGroupsOf(user, omvGroups).sort(byName),
      warned: warnedGroupsOf(user, omvGroups).sort(byName),
      canOpen: typeof opens === "string" ? opens : (opens.get(user.name) ?? []),
    }));
}

/** The search (2): the name, the description and the email address, ignoring case. */
export function matchesSearch(user: UserAccount, search: string): boolean {
  const needle = search.trim().toLocaleLowerCase();
  if (needle === "") {
    return true;
  }
  return [user.name, user.comment ?? "", user.email ?? ""].some((field) =>
    field.toLocaleLowerCase().includes(needle),
  );
}

/** The quick filters (2). "system" is offered only while someone is in a warned system group. */
export type UsersFilter = "all" | "admins" | "ssh" | "nothing" | "system";
export const USERS_FILTERS = [
  "all",
  "admins",
  "ssh",
  "nothing",
  "system",
] as const satisfies readonly UsersFilter[];

/** The list's view: the page's, in memory only, never in the address (UI-4) or storage (UI-13). */
export interface UsersView {
  search: string;
  filter: UsersFilter;
  page: number;
  pageSize: number;
  technical: boolean;
}

export const INITIAL_USERS_VIEW: UsersView = {
  search: "",
  filter: "all",
  page: 0,
  pageSize: USERS_PAGE_SIZE,
  technical: false,
};

/** Whether they can open nothing: only once it is known. */
export const opensNothing = (item: PersonItem): boolean =>
  Array.isArray(item.canOpen) && item.canOpen.length === 0;

export function matchesFilter(item: PersonItem, filter: UsersFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "admins":
      return item.admin;
    case "ssh":
      return item.ssh;
    case "nothing":
      return opensNothing(item);
    case "system":
      return item.warned.length > 0;
  }
}

/** Each quick filter's count over every person, whatever the search. */
export function filterCounts(
  items: readonly PersonItem[],
): Record<UsersFilter, number> {
  const counts = { all: 0, admins: 0, ssh: 0, nothing: 0, system: 0 };
  for (const item of items) {
    for (const filter of USERS_FILTERS) {
      if (matchesFilter(item, filter)) {
        counts[filter] += 1;
      }
    }
  }
  return counts;
}

/** The table's groups (2): Administrators, then People; each by name, empty groups left out. */
export type PeopleGroupKey = "admins" | "people";
export interface PeopleGroup {
  key: PeopleGroupKey;
  items: PersonItem[];
}

export function peopleGroups(items: readonly PersonItem[]): PeopleGroup[] {
  const groups: PeopleGroup[] = [
    { key: "admins", items: items.filter((i) => i.admin) },
    { key: "people", items: items.filter((i) => !i.admin) },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** One page of the grouped rows: the rows counted from the first group's first row, in order. */
export function pageOfGroups(
  groups: readonly PeopleGroup[],
  page: number,
  pageSize: number,
): PeopleGroup[] {
  const from = page * pageSize;
  const to = from + pageSize;
  let at = 0;
  const shown: PeopleGroup[] = [];
  for (const group of groups) {
    const start = Math.max(from - at, 0);
    const end = Math.min(to - at, group.items.length);
    if (start < end) {
      shown.push({ key: group.key, items: group.items.slice(start, end) });
    }
    at += group.items.length;
  }
  return shown;
}

/** The pages there are, at least one, and the page clamped to the last that exists. */
export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
export const clampPage = (page: number, total: number, pageSize: number) =>
  Math.min(Math.max(0, page), pageCount(total, pageSize) - 1);

/** The summary line's facts (2). */
export interface UsersSummary {
  count: number;
  admins: number;
  ssh: number;
  /** People who cannot open any shared folder; null while not known. */
  nothing: number | null;
  /** Each person in a warned system group, by name, with those groups. */
  warned: { name: string; groups: string[] }[];
}

export function usersSummary(items: readonly PersonItem[]): UsersSummary {
  const counts = filterCounts(items);
  const known = items.every((i) => Array.isArray(i.canOpen));
  return {
    count: counts.all,
    admins: counts.admins,
    ssh: counts.ssh,
    nothing: known ? counts.nothing : null,
    warned: items
      .filter((i) => i.warned.length > 0)
      .map((i) => ({ name: i.user.name, groups: i.warned })),
  };
}
