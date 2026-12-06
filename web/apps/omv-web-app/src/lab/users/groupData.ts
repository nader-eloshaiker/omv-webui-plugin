// SPDX-License-Identifier: GPL-3.0-or-later
// The group and home folder prototypes' fixed household (docs/design/redesign-users.md 1.2, 1.3, 5 to
// 8) and the pure words they derive from it. Development only (UI-11): nothing here reaches the
// backend, and the lab never writes (UI-4). The page will take each figure from the reads named
// beside it: the people from UserMgmt.getUserList, the groups from UserMgmt.getGroupList, each
// folder's stored access from ShareMgmt.getList, the drives from FileSystemMgmt.getList.

import type { GroupPictureProps } from "@omv-webui/react-ui-components";

export type Level = "rw" | "ro";
export type Access = Level | "none";

/** The people picker's three levels, in the order its keys 1, 2 and 3 choose them. */
export const ACCESS_OPTIONS = [
  { value: "rw", label: "Read and change" },
  { value: "ro", label: "Read only" },
  { value: "none", label: "No access" },
] as const satisfies readonly { value: Access; label: string }[];

export interface LabPerson {
  name: string;
  /** Their description, or "". */
  line: string;
  /** The signed-in person: "You" follows their name, as on the Users list. */
  you?: true;
}

/** getUserList: the people who use this NAS, by name, as the Users list shows them. */
export const PEOPLE: readonly LabPerson[] = [
  { name: "alex", line: "Alex at home" },
  { name: "example-admin", line: "", you: true },
  { name: "jo", line: "Jo, visiting" },
  { name: "kim", line: "" },
  { name: "lee", line: "Lee at work" },
  { name: "robin", line: "" },
  { name: "sam", line: "Sam, the laptop in the study" },
];

export interface LabDrive {
  name: string;
  type: string;
  /** Free and size, as the drive's reads format them; null when not mounted. */
  free: string | null;
  size: string;
  /** Used, 0 to 1, for the space bar; null when not known. */
  used: number | null;
  /** Free space in TiB, to put the drive with the most first. */
  freeTiB: number;
}

export const DATA_DRIVE: LabDrive = {
  name: "Data drive",
  type: "EXT4",
  free: "1.4 TiB",
  size: "1.8 TiB",
  used: 0.22,
  freeTiB: 1.4,
};
export interface LabFolder {
  name: string;
  /** Its description, or "". */
  line: string;
  /** Shared with Windows and Mac computers, guest access off (for the last-access refusal). */
  smb: boolean;
  /** People's own stored entries (ShareMgmt.getList), which win over a group's for them. */
  own: Readonly<Record<string, Access>>;
}

/** ShareMgmt.getList: the shared folders, all on Data drive. */
export const FOLDERS: readonly LabFolder[] = [
  {
    name: "Photos",
    line: "Family pictures",
    smb: true,
    own: { alex: "rw", robin: "rw", sam: "ro" },
  },
  { name: "Music", line: "Everyone’s music", smb: true, own: {} },
  { name: "Documents", line: "", smb: false, own: {} },
  { name: "Films", line: "Films for the living room", smb: true, own: {} },
  { name: "Games", line: "", smb: true, own: {} },
];

export interface LabGroup {
  name: string;
  line: string;
  /** The group number (getGroupList's gid), shown only under Technical details. */
  gid: number;
  members: readonly string[];
  /** The group's own stored entries, by folder. */
  access: Readonly<Record<string, Access>>;
}

/** getGroupList, by name. */
export const GROUPS: readonly LabGroup[] = [
  {
    name: "family",
    line: "Everyone at home",
    gid: 1001,
    members: ["alex", "sam", "robin"],
    access: { Photos: "rw", Music: "ro" },
  },
  { name: "guests", line: "", gid: 1003, members: [], access: {} },
  {
    name: "kids",
    line: "",
    gid: 1002,
    members: ["jo", "sam"],
    access: { Games: "rw", Music: "ro" },
  },
];

export const READ_AT = "08:57 PM";

// ---- Words -----------------------------------------------------------------------------------

/** Initials for an avatar: the name's first two letters. */
export const initials = (name: string) => Array.from(name).slice(0, 2).join("");

/** "alex", "alex and sam", "alex, sam and robin"; past five, "alex, sam, robin, jo, kim and 2 more". */
export function listWords(items: readonly string[], most = 5): string {
  if (items.length > most) {
    const rest = items.length - most;
    return `${items.slice(0, most).join(", ")} and ${String(rest)} more`;
  }
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;
}

export const countPeople = (n: number) =>
  n === 1 ? "1 person" : `${String(n)} people`;

export const countFolders = (n: number) =>
  n === 1 ? "1 shared folder" : `${String(n)} shared folders`;

/** The level as the picture and the lists say it: "read and change", "read only". */
export const levelWords = (level: Level) =>
  level === "rw" ? "read and change" : "read only";

/** The level as the controls say it: "Read and change", "Read only". */
export const LevelWord: Record<Access, string> = {
  rw: "Read and change",
  ro: "Read only",
  none: "No access",
};

/** The folders a group's entries open, in the folders' order. */
export function opened(
  access: Readonly<Record<string, Access>>,
): { name: string; level: Level }[] {
  return FOLDERS.flatMap((f) => {
    const a = access[f.name] ?? "none";
    return a === "none" ? [] : [{ name: f.name, level: a }];
  });
}

/** The list's Opens cell (5): two by name with their levels, more as a count. */
export function opensCell(access: Readonly<Record<string, Access>>): string {
  const open = opened(access);
  if (open.length > 2) {
    return countFolders(open.length);
  }
  return open.map((o) => `${o.name} (${levelWords(o.level)})`).join(", ");
}

/**
 * The answer's first sentence (6.1): "Everyone in family can open Photos to read and change, and
 * Music to read only." Folders are grouped by level; five or more are counted.
 */
export function opensSentence(
  group: string,
  access: Readonly<Record<string, Access>>,
): string {
  const open = opened(access);
  if (open.length === 0) {
    return `${group} opens no shared folder yet.`;
  }
  const rw = open.filter((o) => o.level === "rw").map((o) => o.name);
  const ro = open.filter((o) => o.level === "ro").map((o) => o.name);
  if (open.length >= 5) {
    return `Everyone in ${group} can open ${countFolders(open.length)}: ${String(rw.length)} to read and change, ${String(ro.length)} to read only.`;
  }
  const parts = [
    rw.length > 0 ? `${listWords(rw)} to read and change` : "",
    ro.length > 0 ? `${listWords(ro)} to read only` : "",
  ].filter(Boolean);
  return `Everyone in ${group} can open ${parts.join(", and ")}.`;
}

/** The members sentence (6.1). */
export function membersSentence(group: string, members: readonly string[]) {
  if (members.length === 0) {
    return `Nobody is in ${group} yet.`;
  }
  return members.length === 1
    ? `1 person is in it: ${listWords(members)}.`
    : `${countPeople(members.length)} are in it: ${listWords(members)}.`;
}

/** Users 9.5's line on a folder row where members have their own choice. */
export function ownLine(folder: LabFolder, members: readonly string[]) {
  const own = members.filter((m) => (folder.own[m] ?? "none") !== "none");
  if (own.length === 0) {
    return null;
  }
  return own.length === 1
    ? "1 member also has their own choice for this folder, which wins for them."
    : `${String(own.length)} members also have their own choice for this folder, which wins for them.`;
}

/**
 * Users 0.10: taking the group's access away would leave nobody with access to a folder shared with
 * Windows and Mac computers. The other groups' entries and people's own entries count.
 */
export function lastAccess(
  group: string,
  folder: LabFolder,
  next: Access,
): boolean {
  if (!folder.smb || next !== "none") {
    return false;
  }
  const others = GROUPS.some(
    (g) => g.name !== group && (g.access[folder.name] ?? "none") !== "none",
  );
  const own = Object.values(folder.own).some((a) => a !== "none");
  return !others && !own;
}

/** The picture's props for a group as stored, with the changes not saved marked. */
export function groupPictureProps(
  group: { name: string; line: string },
  saved: {
    members: readonly string[];
    access: Readonly<Record<string, Access>>;
  },
  now: {
    members: readonly string[];
    access: Readonly<Record<string, Access>>;
  } = saved,
): GroupPictureProps {
  const added = now.members.filter((m) => !saved.members.includes(m));
  const folders = opened(now.access).map((f) => ({
    id: f.name,
    name: f.name,
    level: levelWords(f.level),
    pending: (saved.access[f.name] ?? "none") !== f.level,
  }));
  const count = now.members.length;
  return {
    group: { name: group.name, line: group.line },
    members: now.members.map((m) => ({
      id: m,
      initials: initials(m),
      pending: added.includes(m),
    })),
    membersLabel:
      count === 0
        ? "Nobody yet"
        : count === 1
          ? "1 person"
          : `${String(count)} people`,
    membersLine:
      added.length === 0
        ? undefined
        : added.length === 1
          ? `${added[0] ?? ""} not saved yet`
          : `${String(added.length)} not saved yet`,
    membersLinePending: added.length > 0,
    folders,
    more:
      folders.length > 4 ? `and ${String(folders.length - 4)} more` : undefined,
    noFolders: "No shared folders yet",
  };
}
