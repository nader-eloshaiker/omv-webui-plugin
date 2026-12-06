// SPDX-License-Identifier: GPL-3.0-or-later
// A group's page as one draft, counted and saved by one save bar (redesign-users 6.5; phase 5 users
// design 0.10, 0.11, 9.4, 9.5): who is in it, its description, and its own access to each shared
// folder. The save is two kinds of write, in this order: one setGroup carrying the members and the
// description (one account write, read again just before, 0.11), then ShareMgmt.setPrivileges per
// changed folder, each with the whole list (every other entry kept, entries for accounts that no
// longer exist dropped). No confirmation: taking someone out changes nothing on the disk and can be
// undone here (9.4). The last-access refusal (0.10) is checked before any write and refuses the whole
// save. Pure, so every rule is tested by itself.
import type {
  SharedFolder,
  SharedFolderPrivilegeEntry,
  SharedFolderPrivileges,
  SmbShareRow,
  UserGroup,
  UserMgmtSetGroupRequest,
} from "@omv-webui/react-api-omv/generated";
import {
  anyoneHasAccess,
  changedElsewhere,
  type Access,
} from "../sharedFolders/accessModel.ts";
import { shareOf } from "../sharedFolders/smbModel.ts";
import {
  changedFolders,
  folderValue,
  leavesNobody,
  listToSave,
  type FolderChoices,
  type FolderRow,
} from "../users/accessByAccount.ts";
import {
  descriptionProblem,
  type DescriptionProblem,
} from "../users/nameRules.ts";
import { groupChanged, membersToSave } from "./groupWrites.ts";
import { naturalCompare } from "./groupsTable.ts";

export interface GroupDraft {
  /** Everyone switched on (people whose main group it is included), when changed; null: as stored. */
  members: readonly string[] | null;
  /** The description as typed, when changed; null: as stored. */
  description: string | null;
  /** The group's own entry chosen per folder, by folder UUID. */
  access: FolderChoices;
  /** The members and description the page showed at the first change (0.11); null: as read now. */
  base: Pick<UserGroup, "members" | "comment"> | null;
  /** Each folder's stored list as the rows were first changed on, by UUID (0.10). */
  openedOn: Readonly<Record<string, SharedFolderPrivileges | undefined>> | null;
}

export const EMPTY_GROUP_DRAFT: GroupDraft = {
  members: null,
  description: null,
  access: {},
  base: null,
  openedOn: null,
};

/** What the bar counts: one per person switched, per folder and for the description. */
export interface GroupChanges {
  added: string[];
  removed: string[];
  description: boolean;
  /** The changed folders' rows, in the rows' order. */
  folders: FolderRow[];
  count: number;
}

export const draftEmpty = (draft: GroupDraft): boolean =>
  draft.members === null &&
  draft.description === null &&
  Object.keys(draft.access).length === 0;

/** The folders as the rows were changed on: the stored list each change was made against. */
export function foldersOpenedOn(
  folders: readonly SharedFolder[],
  openedOn: GroupDraft["openedOn"],
): SharedFolder[] {
  if (openedOn === null) {
    return [...folders];
  }
  return folders.map((f) =>
    Object.hasOwn(openedOn, f.uuid)
      ? { ...f, privileges: openedOn[f.uuid] }
      : f,
  );
}

/**
 * The changes, against what is stored: `saved` the members as the page shows them (main group
 * included), `comment` the stored description, `rows` the folders' rows (undefined while read).
 */
export function groupChanges(
  saved: readonly string[],
  comment: string,
  rows: readonly FolderRow[] | undefined,
  draft: GroupDraft,
): GroupChanges {
  const now = draft.members ?? saved;
  const before = new Set(saved);
  const after = new Set(now);
  const added = [...after].filter((n) => !before.has(n)).sort(naturalCompare);
  const removed = [...before].filter((n) => !after.has(n)).sort(naturalCompare);
  const description =
    draft.description !== null && draft.description !== comment;
  const folders = rows === undefined ? [] : changedFolders(rows, draft.access);
  return {
    added,
    removed,
    description,
    folders,
    count:
      added.length + removed.length + folders.length + (description ? 1 : 0),
  };
}

/** The members after a switch changed; null when that brings them back to what is stored. */
export function withMember(
  saved: readonly string[],
  current: readonly string[],
  name: string,
  on: boolean,
): string[] | null {
  const next = on
    ? [...new Set([...current, name])]
    : current.filter((n) => n !== name);
  const same =
    next.length === saved.length && next.every((n) => saved.includes(n));
  return same ? null : next.sort(naturalCompare);
}

/** The choices after a folder row changed; a row set back to what it stores is no change. */
export function withFolderChoice(
  rows: readonly FolderRow[],
  choices: FolderChoices,
  ids: readonly string[],
  value: Access,
): Record<string, Access> {
  const next = new Map(Object.entries(choices));
  for (const id of ids) {
    const row = rows.find((r) => r.id === id);
    if (row === undefined) {
      continue;
    }
    if (value === "blocked" && row.row.stored !== "blocked") {
      continue;
    }
    if (value === row.row.stored) {
      next.delete(id);
    } else {
      next.set(id, value);
    }
  }
  return Object.fromEntries(next);
}

export type GroupSaveStep =
  /** One setGroup: the members (null: as read) and the description (null: as read). */
  | {
      kind: "group";
      members: string[] | null;
      comment: string | null;
    }
  /** One folder's whole list with the group's new entry. */
  | {
      kind: "access";
      uuid: string;
      folder: string;
      value: Access;
      list: SharedFolderPrivilegeEntry[];
    };

/** The writes of the save, in their order (6.5): the group first, then each folder. */
export function planGroupSteps(
  draft: GroupDraft,
  changes: GroupChanges,
  mainGroup: readonly string[],
): GroupSaveStep[] {
  const steps: GroupSaveStep[] = [];
  const membersChanged = changes.added.length > 0 || changes.removed.length > 0;
  if (membersChanged || changes.description) {
    steps.push({
      kind: "group",
      members:
        membersChanged && draft.members !== null
          ? membersToSave(draft.members, mainGroup)
          : null,
      comment: changes.description ? draft.description : null,
    });
  }
  for (const r of changes.folders) {
    const value = folderValue(r, draft.access);
    steps.push({
      kind: "access",
      uuid: r.folder.uuid,
      folder: r.folder.name,
      value,
      list: listToSave(r, value),
    });
  }
  return steps;
}

/** What stops the save before it reads anything again. */
export type GroupProblem =
  | { kind: "description"; problem: DescriptionProblem }
  /** 0.10: the folder would be left with nobody who can open it while it is shared over SMB. */
  | { kind: "lastAccess"; uuid: string; folder: string };

/**
 * The page's own checks, on its reads: the description's rules, and the last-access rule per folder.
 * Without the SMB shares the rule cannot be told, so a list that would let nobody in is refused (fail
 * closed); any other is not.
 */
export function groupProblems(
  draft: GroupDraft,
  steps: readonly GroupSaveStep[],
  shares: readonly SmbShareRow[] | null,
): GroupProblem[] {
  const problems: GroupProblem[] = [];
  if (draft.description !== null) {
    const problem = descriptionProblem(draft.description);
    if (problem !== null) {
      problems.push({ kind: "description", problem });
    }
  }
  for (const step of steps) {
    if (step.kind !== "access") {
      continue;
    }
    const refused =
      shares === null
        ? !anyoneHasAccess(step.list)
        : leavesNobody(shareOf(shares, step.uuid), step.list);
    if (refused) {
      problems.push({
        kind: "lastAccess",
        uuid: step.uuid,
        folder: step.folder,
      });
    }
  }
  return problems;
}

/** What the reads made just before the first write found (0.10, 0.11). */
export type GroupRefusal =
  | { kind: "gone" }
  /** The members or the description differ from what the page showed. */
  | { kind: "changed" }
  | { kind: "folderGone"; folder: string }
  | { kind: "accessChanged"; uuid: string; folder: string }
  | { kind: "lastAccess"; uuid: string; folder: string };

export function recheckGroup(input: {
  steps: readonly GroupSaveStep[];
  /** What the page showed: the draft's base, or the group as read. */
  shown: Pick<UserGroup, "members" | "comment">;
  /** getGroup just now; null when it says the group does not exist. */
  now: Pick<UserGroup, "members" | "comment"> | null;
  /** The stored lists the rows were changed on, by UUID. */
  openedOn: Readonly<Record<string, SharedFolderPrivileges | undefined>>;
  folders: readonly SharedFolder[];
  shares: readonly SmbShareRow[];
}): GroupRefusal | null {
  if (input.now === null) {
    return { kind: "gone" };
  }
  if (
    input.steps.some((s) => s.kind === "group") &&
    groupChanged(input.shown, input.now)
  ) {
    return { kind: "changed" };
  }
  for (const step of input.steps) {
    if (step.kind !== "access") {
      continue;
    }
    const folder = input.folders.find((f) => f.uuid === step.uuid);
    if (folder === undefined) {
      return { kind: "folderGone", folder: step.folder };
    }
    if (changedElsewhere(input.openedOn[step.uuid], folder.privileges)) {
      return { kind: "accessChanged", uuid: step.uuid, folder: step.folder };
    }
    if (leavesNobody(shareOf(input.shares, step.uuid), step.list)) {
      return { kind: "lastAccess", uuid: step.uuid, folder: step.folder };
    }
  }
  return null;
}

/** setGroup's body from the group just read, with the step's changes (0.11); `gid` never sent. */
export function groupStepRequest(
  now: Pick<UserGroup, "name" | "comment" | "members">,
  step: Extract<GroupSaveStep, { kind: "group" }>,
): UserMgmtSetGroupRequest {
  return {
    name: now.name,
    comment: step.comment ?? now.comment ?? "",
    members: step.members ?? [...(now.members ?? [])],
  };
}

/** The draft after a step was written: that part leaves it, the rest stays changed. */
export function afterGroupStep(
  draft: GroupDraft,
  step: GroupSaveStep,
): GroupDraft {
  if (step.kind === "group") {
    return { ...draft, members: null, description: null, base: null };
  }
  const access = Object.fromEntries(
    Object.entries(draft.access).filter(([uuid]) => uuid !== step.uuid),
  );
  const openedOn =
    draft.openedOn === null
      ? null
      : Object.fromEntries(
          Object.entries(draft.openedOn).filter(([uuid]) => uuid !== step.uuid),
        );
  return {
    ...draft,
    access,
    openedOn: Object.keys(access).length === 0 ? null : openedOn,
  };
}

/** A folder the group's own entry opens, for the picture: as chosen now, marked when not saved. */
export interface GroupOpensNow {
  id: string;
  name: string;
  level: "rw" | "ro";
  /** The entry differs from what is stored. */
  pending: boolean;
}

/** The folders the group's own entries open with the reader's choices, in the rows' order. */
export function groupOpensNow(
  rows: readonly FolderRow[],
  choices: FolderChoices,
): GroupOpensNow[] {
  return rows.flatMap((r) => {
    const value = folderValue(r, choices);
    return value === "rw" || value === "ro"
      ? [
          {
            id: r.id,
            name: r.folder.name,
            level: value,
            pending: value !== r.row.stored,
          },
        ]
      : [];
  });
}

/**
 * Users 9.5: the members (as the page has them now) who also have an entry of their own in this
 * folder, in natural order. Each gets the most their routes give, and a block on any keeps them out.
 */
export function membersWithOwnChoice(
  r: FolderRow,
  members: readonly string[],
): string[] {
  return r.model.rows
    .filter(
      (u) =>
        u.kind === "user" && members.includes(u.name) && u.stored !== "none",
    )
    .map((u) => u.name)
    .sort(naturalCompare);
}
