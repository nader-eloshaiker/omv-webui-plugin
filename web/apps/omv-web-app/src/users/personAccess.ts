// SPDX-License-Identifier: GPL-3.0-or-later
// What one person can open, and through which route (redesign-users 0, 1.1, 3.1, 3.3, 3.4, 4 and 10):
// the folder rows of their page and of "Add a person", the line under each row, the answer's folder
// lists, what each group opens, and the access picture's routes. Every decision is the access
// model's (accessModel.ts decideRoutes, the shares slice's 0.4): a 0 on any route refuses, otherwise
// the most any route gives applies, their own route first on a tie. So the page, its picture, the
// Users list (canOpen.ts) and the Shared folders list agree. Pure.
//
// `AccessState` is what the page shows: the reader's choices for the person's own entries (by folder
// UUID) over what is stored, and the groups made in OMV the person is in, as chosen. The stored state
// is the same with no choices and the groups as read.
import type { AccessPictureRoute } from "@atrium-ui/react-ui-components";
import {
  decideRoutes,
  storedByAccount,
  type Access,
  type DecidedAccess,
  type StoredByAccount,
} from "../sharedFolders/accessModel.ts";
import { guestMode } from "../sharedFolders/smbModel.ts";
import type { FolderChoices, FolderRow } from "./accessByAccount.ts";
import { byName } from "./usersList.ts";

/** One shared folder on a person's page: its access row, and its stored entries by account. */
export interface PersonFolder extends FolderRow {
  stored: StoredByAccount;
}

/** The person's own choices over what is stored, and the OMV groups they are in. */
export interface AccessState {
  choices: FolderChoices;
  groups: readonly string[];
}

export const personFolders = (rows: readonly FolderRow[]): PersonFolder[] =>
  rows.map((r) => ({ ...r, stored: storedByAccount(r.folder.privileges) }));

const RANK: Record<Access, number> = { blocked: -1, none: 0, ro: 1, rw: 2 };

const sortedGroups = (groups: readonly string[]) => [...groups].sort(byName);

/** The person's own entry as the page shows it: the reader's choice, else what is stored. */
export const ownValue = (
  f: PersonFolder,
  name: string,
  choices: FolderChoices,
): Access => choices[f.folder.uuid] ?? f.stored.own.get(name) ?? "none";

const groupValues = (f: PersonFolder, groups: readonly string[]) =>
  sortedGroups(groups).map(
    (g) => [g, f.stored.viaGroup.get(g) ?? "none"] as const,
  );

/** Which route decides this folder for the person, as the page shows it; null when none lets them in. */
export const decideFolder = (
  f: PersonFolder,
  name: string,
  state: AccessState,
): DecidedAccess | null =>
  decideRoutes(ownValue(f, name, state.choices), groupValues(f, state.groups));

/** Whether guests can open the folder: its SMB share's guest access is on. */
export const guestsOpen = (f: Pick<FolderRow, "share">): boolean =>
  f.share !== undefined && guestMode(f.share.guest) !== "no";

/** The folders the person can open, by level, each in natural order of name (3.1's answer). */
export function opensOf(
  folders: readonly PersonFolder[],
  name: string,
  state: AccessState,
): { rw: string[]; ro: string[] } {
  const rw: string[] = [];
  const ro: string[] = [];
  for (const f of folders) {
    const decided = decideFolder(f, name, state);
    if (decided?.access === "rw") {
      rw.push(f.folder.name);
    } else if (decided?.access === "ro") {
      ro.push(f.folder.name);
    }
  }
  return { rw: rw.sort(byName), ro: ro.sort(byName) };
}

/** The line under a folder's row that names a group's route (3.3). */
export type FolderLine =
  /** "Also gets Read and change through family": a group gives as much as the row, or more. */
  | { kind: "through"; access: "rw" | "ro"; group: string }
  /** "Blocked through kids: alex cannot open it, whatever is chosen here." */
  | { kind: "blockedThrough"; group: string }
  /** Their own row is Blocked although a group gives access: "Blocked: cannot open it, even through family." */
  | { kind: "blockedOwn"; group: string };

export function folderLine(
  f: PersonFolder,
  name: string,
  state: AccessState,
): FolderLine | null {
  const own = ownValue(f, name, state.choices);
  const groups = groupValues(f, state.groups);
  const blocking = groups.find(([, value]) => value === "blocked");
  if (blocking !== undefined) {
    return { kind: "blockedThrough", group: blocking[0] };
  }
  let best: { group: string; access: "rw" | "ro" } | null = null;
  for (const [group, value] of groups) {
    if (
      (value === "rw" || value === "ro") &&
      (best === null || RANK[value] > RANK[best.access])
    ) {
      best = { group, access: value };
    }
  }
  if (best === null) {
    return null;
  }
  if (own === "blocked") {
    return { kind: "blockedOwn", group: best.group };
  }
  return RANK[best.access] >= RANK[own]
    ? { kind: "through", access: best.access, group: best.group }
    : null;
}

/** The folders a group gives access to (7 or 5), in natural order: "Opens Photos and Music" (3.4). */
export const groupOpens = (
  folders: readonly PersonFolder[],
  group: string,
): string[] =>
  folders
    .filter((f) => {
      const value = f.stored.viaGroup.get(group);
      return value === "rw" || value === "ro";
    })
    .map((f) => f.folder.name)
    .sort(byName);

const sameDecision = (a: DecidedAccess | null, b: DecidedAccess | null) =>
  a === null || b === null
    ? a === b
    : a.access === b.access &&
      a.via.kind === b.via.kind &&
      (a.via.kind === "own" ||
        (b.via.kind === "group" && a.via.group === b.via.group));

/**
 * The access picture's routes (1.1): their own route first (only when it decides a folder, or a folder
 * it decided is being taken away), then one per group they are in, in natural order. A folder stands
 * once, on the route that decides it. With `stored`, what the page has changed and not saved is marked
 * pending: a folder whose route or level changes, a folder taken away (drawn "taken away" on their own
 * route), and a group just switched on.
 */
export function pictureRoutes(
  folders: readonly PersonFolder[],
  name: string,
  now: AccessState,
  stored?: AccessState,
): AccessPictureRoute[] {
  const decided = folders.map((f) => ({
    f,
    now: decideFolder(f, name, now),
    before: stored === undefined ? undefined : decideFolder(f, name, stored),
  }));
  const chip = (d: (typeof decided)[number]) => ({
    id: d.f.folder.uuid,
    name: d.f.folder.name,
    level: d.now?.access ?? ("none" as const),
    guests: guestsOpen(d.f) && d.now?.access !== "blocked",
    pending: d.before !== undefined && !sameDecision(d.before, d.now),
  });
  const ownFolders = decided.filter((d) => d.now?.via.kind === "own").map(chip);
  // Access taken away stays on their own row, as "taken away", until it is saved.
  const takenAway = decided
    .filter(
      (d) =>
        d.now === null &&
        d.before !== undefined &&
        d.before !== null &&
        d.before.access !== "blocked",
    )
    .map((d) => ({ ...chip(d), level: "none" as const, pending: true }));
  const routes: AccessPictureRoute[] = [];
  const own = [...ownFolders, ...takenAway].sort((a, b) =>
    byName(a.name, b.name),
  );
  if (own.length > 0) {
    routes.push({ id: "own", kind: "own", name: "own", folders: own });
  }
  for (const group of sortedGroups(now.groups)) {
    routes.push({
      id: `group:${group}`,
      kind: "group",
      name: group,
      folders: decided
        .filter((d) => d.now?.via.kind === "group" && d.now.via.group === group)
        .map(chip),
      opensNothing: groupOpens(folders, group).length === 0,
      pending: stored !== undefined && !stored.groups.includes(group),
    });
  }
  return routes;
}

/** Names joined as a sentence lists them: "Photos, Music and Films". */
export const listWords = (items: readonly string[]): string =>
  new Intl.ListFormat(undefined, { type: "conjunction" }).format(items);
