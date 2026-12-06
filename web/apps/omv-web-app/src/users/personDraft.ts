// SPDX-License-Identifier: GPL-3.0-or-later
// The one draft of a person's page and its one save (redesign-users 3.8; phase 5 users design 0.5,
// 0.8, 0.10, 0.11, 3.5, 4.2): what the reader changed (folder access rows, groups, the role, SSH, the
// description and the email address), how many changes that is and what they are, what refuses the
// save before anything is written (a field that is not valid, a folder left with nobody, a choice the
// self rule forbids), and the writes in their order: one setUser for the whole account (one re-read,
// one write), then ShareMgmt.setPrivileges per changed folder. Each written step leaves the draft, so
// after a failure the draft is what is still to save and "Try again" starts at the write that failed.
// Pure, so every rule is tested by itself. The password is never part of this draft (UI-6).
import type {
  SharedFolder,
  SharedFolderPrivileges,
  SmbShareRow,
  UserAccount,
  UserGroup,
  UserMgmtSetUserRequest,
} from "@omv-webui/react-api-omv/generated";
import {
  anyoneHasAccess,
  changedElsewhere,
  type Access,
} from "../sharedFolders/accessModel.ts";
import { shareOf } from "../sharedFolders/smbModel.ts";
import {
  leavesNobody,
  listToSave,
  type FolderChoices,
} from "./accessByAccount.ts";
import { descriptionProblem } from "./nameRules.ts";
import type { PersonFolder } from "./personAccess.ts";
import { emailProblem } from "./personPage.ts";
import {
  groupsToSend,
  isAdministrator,
  mayRemoveAdmin,
  mayUseSsh,
  shellToSend,
  type SelfReading,
} from "./userModel.ts";
import { byName } from "./usersList.ts";

export interface PersonDraft {
  /** The person's own entry per folder, by UUID, where the reader changed it. */
  access: FolderChoices;
  /** Each changed folder's stored list when the reader first changed it (0.11, R4). */
  openedOn: Readonly<Record<string, SharedFolderPrivileges | undefined>>;
  /** The OMV groups chosen; null while unchanged. */
  groups: readonly string[] | null;
  admin: boolean | null;
  ssh: boolean | null;
  description: string | null;
  email: string | null;
}

export const EMPTY_PERSON_DRAFT: PersonDraft = {
  access: {},
  openedOn: {},
  groups: null,
  admin: null,
  ssh: null,
  description: null,
  email: null,
};

/** What the page read: the person, the OMV groups they are in, and the folder rows. */
export interface PersonBase {
  person: UserAccount;
  groups: readonly string[];
  folders: readonly PersonFolder[];
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

export const storedOwn = (f: PersonFolder, name: string): Access =>
  f.stored.own.get(name) ?? "none";

/** The groups as the page shows them. */
export const draftGroups = (base: PersonBase, draft: PersonDraft) =>
  draft.groups ?? base.groups;

/** The role and SSH as the page shows them. */
export const draftPowers = (base: PersonBase, draft: PersonDraft) => ({
  admin: draft.admin ?? isAdministrator(base.person),
  ssh: draft.ssh ?? mayUseSsh(base.person),
});

export const draftDescription = (base: PersonBase, draft: PersonDraft) =>
  draft.description ?? base.person.comment ?? "";

export const draftEmail = (base: PersonBase, draft: PersonDraft) =>
  draft.email ?? base.person.email ?? "";

// ---- Changing the draft ------------------------------------------------------------------------------

/** One folder's row set to `value`: set back to what it stores, it is no longer a change. */
export function withAccess(
  base: PersonBase,
  draft: PersonDraft,
  uuid: string,
  value: Access,
): PersonDraft {
  const f = base.folders.find((x) => x.folder.uuid === uuid);
  if (f === undefined) {
    return draft;
  }
  const { [uuid]: _choice, ...access } = draft.access;
  const { [uuid]: _opened, ...openedOn } = draft.openedOn;
  if (value === storedOwn(f, base.person.name)) {
    return { ...draft, access, openedOn };
  }
  return {
    ...draft,
    access: { ...access, [uuid]: value },
    openedOn: {
      ...openedOn,
      [uuid]: Object.hasOwn(draft.openedOn, uuid)
        ? draft.openedOn[uuid]
        : f.folder.privileges,
    },
  };
}

export const withGroups = (
  base: PersonBase,
  draft: PersonDraft,
  groups: readonly string[],
): PersonDraft => ({
  ...draft,
  groups: sameSet(groups, base.groups) ? null : [...groups].sort(byName),
});

export function withPowers(
  base: PersonBase,
  draft: PersonDraft,
  next: { admin?: boolean; ssh?: boolean },
): PersonDraft {
  const out = { ...draft };
  if (next.admin !== undefined) {
    out.admin = next.admin === isAdministrator(base.person) ? null : next.admin;
  }
  if (next.ssh !== undefined) {
    out.ssh = next.ssh === mayUseSsh(base.person) ? null : next.ssh;
  }
  return out;
}

export const withDescription = (
  base: PersonBase,
  draft: PersonDraft,
  value: string,
): PersonDraft => ({
  ...draft,
  description: value === (base.person.comment ?? "") ? null : value,
});

export const withEmail = (
  base: PersonBase,
  draft: PersonDraft,
  value: string,
): PersonDraft => ({
  ...draft,
  email: value === (base.person.email ?? "") ? null : value,
});

// ---- What changed ------------------------------------------------------------------------------------

export interface PersonChanges {
  /** Each change counts once: a folder, a group joined or left, the role, SSH, a field. */
  count: number;
  /** The folders whose own entry changes, in natural order. */
  folders: PersonFolder[];
  joined: string[];
  left: string[];
  admin: "make" | "remove" | null;
  ssh: "allow" | "remove" | null;
  description: boolean;
  email: boolean;
  /** Anything the one setUser writes. */
  account: boolean;
  /** The role or SSH: confirmed before anything is written (users 3.5). */
  powers: boolean;
}

export function personChanges(
  base: PersonBase,
  draft: PersonDraft,
): PersonChanges {
  const name = base.person.name;
  const folders = base.folders.filter((f) => {
    const chosen = draft.access[f.folder.uuid];
    return chosen !== undefined && chosen !== storedOwn(f, name);
  });
  const groups = draftGroups(base, draft);
  const joined = groups.filter((g) => !base.groups.includes(g)).sort(byName);
  const left = base.groups.filter((g) => !groups.includes(g)).sort(byName);
  const powers = draftPowers(base, draft);
  const wasAdmin = isAdministrator(base.person);
  const wasSsh = mayUseSsh(base.person);
  const admin =
    powers.admin === wasAdmin ? null : powers.admin ? "make" : "remove";
  const ssh = powers.ssh === wasSsh ? null : powers.ssh ? "allow" : "remove";
  const description =
    draftDescription(base, draft) !== (base.person.comment ?? "");
  const email = draftEmail(base, draft) !== (base.person.email ?? "");
  const account =
    joined.length > 0 ||
    left.length > 0 ||
    admin !== null ||
    ssh !== null ||
    description ||
    email;
  return {
    count:
      folders.length +
      joined.length +
      left.length +
      Number(admin !== null) +
      Number(ssh !== null) +
      Number(description) +
      Number(email),
    folders,
    joined,
    left,
    admin,
    ssh,
    description,
    email,
    account,
    powers: admin !== null || ssh !== null,
  };
}

// ---- What refuses the save before anything is written ------------------------------------------------

export type PersonProblem =
  | { kind: "description"; key: "tooLong" | "chars" }
  | { kind: "email" }
  /** The folder would be left with nobody while shared over SMB with guest access off (0.10). */
  | { kind: "lastAccess"; uuid: string; folder: string }
  /** Taking away administrator rights from the reader, or from anyone while the reader is not known (0.8). */
  | { kind: "selfAdmin"; self: SelfReading }
  /** The privilege group is not on the NAS, or could not be read (0.10, 3.6). */
  | { kind: "noGroup"; group: "admin" | "ssh" };

/** How the read of one privilege group stands, for the save's own check. */
export type GroupKnown = "ok" | "missing" | "unknown";

/** The new list a changed folder sends, from the stored list the row was changed on. */
export const folderList = (f: PersonFolder, value: Access) =>
  listToSave(f, value);

export function personProblems(input: {
  base: PersonBase;
  draft: PersonDraft;
  changes: PersonChanges;
  self: SelfReading;
  adminGroup: GroupKnown;
  sshGroup: GroupKnown;
}): PersonProblem[] {
  const { base, draft, changes } = input;
  const out: PersonProblem[] = [];
  if (changes.description) {
    const issue = descriptionProblem(draftDescription(base, draft));
    if (issue !== null) {
      out.push({ kind: "description", key: issue.key });
    }
  }
  if (changes.email && emailProblem(draftEmail(base, draft).trim())) {
    out.push({ kind: "email" });
  }
  if (changes.admin === "remove" && !mayRemoveAdmin(input.self)) {
    out.push({ kind: "selfAdmin", self: input.self });
  }
  if (changes.admin === "make" && input.adminGroup !== "ok") {
    out.push({ kind: "noGroup", group: "admin" });
  }
  if (changes.ssh === "allow" && input.sshGroup !== "ok") {
    out.push({ kind: "noGroup", group: "ssh" });
  }
  for (const f of changes.folders) {
    const value = draft.access[f.folder.uuid] ?? "none";
    if (leavesNobody(f.share, folderList(f, value))) {
      out.push({
        kind: "lastAccess",
        uuid: f.folder.uuid,
        folder: f.folder.name,
      });
    }
  }
  return out;
}

// ---- The writes --------------------------------------------------------------------------------------

export type PersonStep =
  { kind: "account" } | { kind: "access"; uuid: string; folder: string };

/** One setUser first when the account changes, then one setPrivileges per changed folder (3.8). */
export const planPersonSteps = (changes: PersonChanges): PersonStep[] => [
  ...(changes.account ? [{ kind: "account" } as const] : []),
  ...changes.folders.map(
    (f) =>
      ({
        kind: "access",
        uuid: f.folder.uuid,
        folder: f.folder.name,
      }) as const,
  ),
];

/** The draft with a written step's part taken out: what is still to save. */
export function afterPersonStep(
  draft: PersonDraft,
  step: PersonStep,
): PersonDraft {
  if (step.kind === "account") {
    return {
      ...draft,
      groups: null,
      admin: null,
      ssh: null,
      description: null,
      email: null,
    };
  }
  const { [step.uuid]: _choice, ...access } = draft.access;
  const { [step.uuid]: _opened, ...openedOn } = draft.openedOn;
  return { ...draft, access, openedOn };
}

/** The fields the account's setUser writes, so a re-read difference in them does not stop it (0.11). */
export const savingFields = (
  changes: PersonChanges,
): ("email" | "comment")[] => [
  ...(changes.email ? (["email"] as const) : []),
  ...(changes.description ? (["comment"] as const) : []),
];

/**
 * The account's change on what getUser just read (0.5, 0.11): the whole groups list (every system
 * group kept, the two privilege groups and the OMV groups as chosen), the shell that follows SSH, and
 * the description and the email address when changed.
 */
export function accountChange(
  base: PersonBase,
  draft: PersonDraft,
  changes: PersonChanges,
  now: UserAccount,
  omvGroups: readonly Pick<UserGroup, "name">[],
): Partial<
  Pick<UserMgmtSetUserRequest, "groups" | "shell" | "email" | "comment">
> {
  const powers = draftPowers(base, draft);
  return {
    groups: groupsToSend(now, omvGroups, {
      admin: powers.admin,
      ssh: powers.ssh,
      omvGroups: draftGroups(base, draft),
    }),
    shell: shellToSend(now.shell, mayUseSsh(now), powers.ssh),
    ...(changes.description ? { comment: draftDescription(base, draft) } : {}),
    ...(changes.email ? { email: draftEmail(base, draft).trim() } : {}),
  };
}

/** 0.8 once more, on what was read just before writing: never take away the reader's own rights. */
export const refusesSelf = (
  now: UserAccount,
  admin: boolean,
  self: SelfReading,
): boolean => isAdministrator(now) && !admin && !mayRemoveAdmin(self);

/** What the re-read of the folders and the SMB shares refuses before anything is written. */
export type FolderRefusal =
  | { kind: "folderGone"; folders: string[] }
  | { kind: "folderChanged"; folders: SharedFolder[] }
  | { kind: "lastAccess"; uuids: string[] };

/**
 * The changed folders checked on what was read just now (0.10, 0.11): a folder no longer there; a
 * stored list that changed since the row was changed; a list that would leave nobody while shared over
 * SMB with guest access off. Without the SMB list, a list that lets nobody in is refused (fail closed).
 */
export function recheckFolders(input: {
  changes: PersonChanges;
  draft: PersonDraft;
  folders: readonly SharedFolder[];
  shares: readonly SmbShareRow[] | null;
}): FolderRefusal | null {
  const gone: string[] = [];
  const changed: SharedFolder[] = [];
  const nobody: string[] = [];
  for (const f of input.changes.folders) {
    const uuid = f.folder.uuid;
    const now = input.folders.find((x) => x.uuid === uuid);
    if (now === undefined) {
      gone.push(f.folder.name);
      continue;
    }
    const opened = Object.hasOwn(input.draft.openedOn, uuid)
      ? input.draft.openedOn[uuid]
      : f.folder.privileges;
    if (changedElsewhere(opened, now.privileges)) {
      changed.push(now);
      continue;
    }
    const list = folderList(f, input.draft.access[uuid] ?? "none");
    const refused =
      input.shares === null
        ? !anyoneHasAccess(list)
        : leavesNobody(shareOf(input.shares, uuid), list);
    if (refused) {
      nobody.push(uuid);
    }
  }
  if (gone.length > 0) {
    return { kind: "folderGone", folders: gone };
  }
  if (changed.length > 0) {
    return { kind: "folderChanged", folders: changed };
  }
  return nobody.length > 0 ? { kind: "lastAccess", uuids: nobody } : null;
}

/**
 * Runs the steps one after another through `write`, telling each change of state to `onStatus`. A
 * failure stops there (3.8): the steps before it are written, the rest are not tried. Nothing is
 * retried (UI-14).
 */
export async function runPersonSteps(
  steps: readonly PersonStep[],
  write: (step: PersonStep) => Promise<void>,
  onStatus: (index: number, status: "running" | "done" | "failed") => void,
): Promise<{ failedAt: number | null; error?: unknown }> {
  for (const [index, step] of steps.entries()) {
    onStatus(index, "running");
    try {
      await write(step);
    } catch (error) {
      onStatus(index, "failed");
      return { failedAt: index, error };
    }
    onStatus(index, "done");
  }
  return { failedAt: null };
}

export const draftEmpty = (draft: PersonDraft): boolean =>
  Object.keys(draft.access).length === 0 &&
  draft.groups === null &&
  draft.admin === null &&
  draft.ssh === null &&
  draft.description === null &&
  draft.email === null;
