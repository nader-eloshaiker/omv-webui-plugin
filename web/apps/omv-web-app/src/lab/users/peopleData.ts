// SPDX-License-Identifier: GPL-3.0-or-later
// The people prototypes' fixtures and the pure logic they derive (docs/design/redesign-users.md 1.1,
// 2 and 3). Development only (UI-11): nothing here reaches the backend and the lab never writes
// (UI-4). Every fact is shaped like the read that would give it on a real NAS:
// - people: `UserMgmt.getUserList` (name, comment, email, groups; administrator and SSH from the
//   groups `openmediavault-admin` and `_ssh`, users 0.5);
// - groups: `UserMgmt.getGroupList` (name, comment, members);
// - folders: `ShareMgmt.getList` (name, comment, privileges), `SMB.getShareList` (shared over SMB,
//   guest access);
// - the signed-in person: the session's `getUserByContext`.
import type {
  AccessPictureFolder,
  AccessPictureLevel,
  AccessPictureRoute,
} from "@omv-webui/react-ui-components";

export type Level = AccessPictureLevel;
/** What a stored entry can be: read and change, read only, or 0 (blocked). */
export type Grant = Exclude<Level, "none">;

export const HOST = "nas";
export const DRIVE = "Data drive";
export const SIGNED_IN = "example-admin";

export interface LabFolder {
  name: string;
  /** The folder's description, or "" (then "on Data drive" stands under its name). */
  description: string;
  /** Shared with Windows and Mac computers. */
  smb: boolean;
  /** Guest access on. */
  guest: boolean;
}

/** In natural order of name, as the folder rows list them. */
export const FOLDERS: readonly LabFolder[] = [
  {
    name: "Documents",
    description: "Letters and papers",
    smb: true,
    guest: false,
  },
  {
    name: "Films",
    description: "Films for the living room",
    smb: true,
    guest: false,
  },
  { name: "Games", description: "", smb: true, guest: true },
  { name: "Music", description: "", smb: true, guest: false },
  { name: "Photos", description: "Family pictures", smb: true, guest: false },
];

export interface LabGroup {
  name: string;
  description: string;
  members: readonly string[];
}

export const GROUPS: readonly LabGroup[] = [
  {
    name: "family",
    description: "Everyone at home",
    members: ["alex", "sam", "robin"],
  },
  {
    name: "kids",
    description: "The children's computers",
    members: ["sam", "jo"],
  },
];

export interface LabPerson {
  name: string;
  description: string;
  email: string;
  /** The OMV groups they are in, by name. */
  groups: readonly string[];
  admin: boolean;
  ssh: boolean;
  /** System groups other than users, openmediavault-admin and _ssh (users 3.4). */
  system: readonly string[];
  keys: number;
}

export const PEOPLE: readonly LabPerson[] = [
  {
    name: "alex",
    description: "Alex at home",
    email: "",
    groups: ["family"],
    admin: false,
    ssh: false,
    system: [],
    keys: 0,
  },
  {
    name: "example-admin",
    description: "",
    email: "",
    groups: [],
    admin: true,
    ssh: false,
    system: [],
    keys: 0,
  },
  {
    name: "jo",
    description: "Jo, visiting",
    email: "",
    groups: ["kids"],
    admin: false,
    ssh: false,
    system: [],
    keys: 0,
  },
  {
    name: "kim",
    description: "",
    email: "",
    groups: [],
    admin: false,
    ssh: false,
    system: [],
    keys: 0,
  },
  {
    name: "lee",
    description: "Lee at work",
    email: "lee@example.org",
    groups: [],
    admin: true,
    ssh: true,
    system: [],
    keys: 1,
  },
  {
    name: "robin",
    description: "",
    email: "",
    groups: ["family"],
    admin: false,
    ssh: false,
    system: [],
    keys: 0,
  },
  {
    name: "sam",
    description: "Sam, the laptop in the study",
    email: "",
    groups: ["family", "kids"],
    admin: false,
    ssh: false,
    system: [],
    keys: 0,
  },
];

/** Each folder's stored entries for people and for groups (`ShareMgmt.getList` privileges). */
export const PRIVILEGES: Readonly<
  Record<
    string,
    {
      people: Readonly<Record<string, Grant>>;
      groups: Readonly<Record<string, Grant>>;
    }
  >
> = {
  Documents: {
    people: { alex: "ro", "example-admin": "rw", lee: "rw" },
    groups: {},
  },
  Films: { people: { alex: "ro" }, groups: {} },
  Games: { people: {}, groups: { kids: "rw" } },
  Music: {
    people: { alex: "rw", sam: "blocked" },
    groups: { family: "ro", kids: "ro" },
  },
  Photos: { people: {}, groups: { family: "rw" } },
};

/** System groups and what they mean (users 0.5); `warned` ones give control of the NAS. */
export const SYSTEM_GROUP_WORDS: Readonly<
  Record<string, { words: string; warned: boolean }>
> = {
  root: {
    words: "the NAS's superuser group; it also allows SSH sign-in",
    warned: true,
  },
  sudo: { words: "can run anything as the NAS's superuser", warned: true },
  disk: { words: "can read and write every disk directly", warned: true },
  adm: { words: "can read the NAS's logs", warned: false },
};

// ---- Words ------------------------------------------------------------------------------------

export const initials = (name: string) => name.slice(0, 2);

/** "a", "a and b", "a, b and c". */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;
}

/** At most `max` names, then "and N more" (users 0.2). */
export function someWords(items: readonly string[], max: number): string {
  if (items.length <= max + 1) {
    return listWords(items);
  }
  return `${items.slice(0, max).join(", ")} and ${String(items.length - max)} more`;
}

export const LEVEL_TITLE: Record<Level, string> = {
  rw: "Read and change",
  ro: "Read only",
  none: "No access",
  blocked: "Blocked",
};

export const LEVEL_WORDS: Record<Level, string> = {
  rw: "read and change",
  ro: "read only",
  none: "no access",
  blocked: "blocked",
};

/** The access choices in the order keys 1, 2, 3 choose them; Blocked only on a row that holds it. */
export const LEVEL_OPTIONS = [
  { value: "rw", label: "Read and change" },
  { value: "ro", label: "Read only" },
  { value: "none", label: "No access" },
  { value: "blocked", label: "Blocked" },
] as const satisfies readonly { value: Level; label: string }[];

export const NORMAL_LEVELS: readonly Level[] = ["rw", "ro", "none"];

// ---- Who can open what ------------------------------------------------------------------------

/** A person's own stored entries, by folder; a folder with no entry is "none". */
export function ownEntries(name: string): Record<string, Level> {
  return Object.fromEntries(
    FOLDERS.map((f) => [f.name, PRIVILEGES[f.name]?.people[name] ?? "none"]),
  );
}

const RANK: Record<Level, number> = { none: 0, blocked: 0, ro: 1, rw: 2 };

/** What the groups give on a folder: the best level, and the first group that gives it. */
export function groupGrant(
  folder: string,
  groups: readonly string[],
): { level: Level; group: string } | null {
  let best: { level: Level; group: string } | null = null;
  for (const g of groups) {
    const level = PRIVILEGES[folder]?.groups[g];
    if (level !== undefined && level !== "blocked") {
      if (best === null || RANK[level] > RANK[best.level]) {
        best = { level, group: g };
      }
    }
  }
  return best;
}

export interface Decided {
  folder: string;
  level: Level;
  /** "own" when their own entry decides (shares 0.4: it wins over the groups'), else the group. */
  via: "own" | string | null;
  /** What the groups would give, for the row's line. */
  grant: { level: Level; group: string } | null;
}

/** For each folder, the level that holds and the route that decides it. */
export function decide(
  own: Readonly<Record<string, Level>>,
  groups: readonly string[],
): Decided[] {
  return FOLDERS.map((f) => {
    const mine = own[f.name] ?? "none";
    const grant = groupGrant(f.name, groups);
    if (mine !== "none") {
      return { folder: f.name, level: mine, via: "own", grant };
    }
    if (grant) {
      return { folder: f.name, level: grant.level, via: grant.group, grant };
    }
    return { folder: f.name, level: "none", via: null, grant: null };
  });
}

const opens = (d: Decided) => d.level === "rw" || d.level === "ro";

/**
 * The access picture's routes: their own access first (when any entry is theirs), then each group by
 * name. Each folder stands on the route that decides it. `saved` gives the stored state, so a
 * change not saved yet is marked pending.
 */
export function accessRoutes(
  now: { own: Readonly<Record<string, Level>>; groups: readonly string[] },
  saved?: { own: Readonly<Record<string, Level>>; groups: readonly string[] },
): AccessPictureRoute[] {
  const d = decide(now.own, now.groups);
  const before = saved ? decide(saved.own, saved.groups) : d;
  const was = new Map(before.map((b) => [b.folder, b]));
  const chip = (x: Decided): AccessPictureFolder => {
    const b = was.get(x.folder);
    const folder = FOLDERS.find((f) => f.name === x.folder);
    return {
      id: x.folder,
      name: x.folder,
      level: x.level,
      guests: Boolean(folder?.smb && folder.guest) && opens(x),
      pending: b !== undefined && (b.level !== x.level || b.via !== x.via),
    };
  };
  const routes: AccessPictureRoute[] = [];
  const own = d.filter((x) => x.via === "own");
  // Access taken away stays on its row, dashed, until it is saved.
  const gone = saved
    ? before.filter(
        (b) =>
          b.via === "own" &&
          d.some((x) => x.folder === b.folder && x.level === "none"),
      )
    : [];
  if (own.length > 0 || gone.length > 0) {
    routes.push({
      id: "own",
      kind: "own",
      name: "own",
      folders: [
        ...own.map(chip),
        ...gone.map((g) => ({
          id: g.folder,
          name: g.folder,
          level: "none" as const,
          pending: true,
        })),
      ].sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  for (const g of [...now.groups].sort()) {
    const decided = d.filter((x) => x.via === g);
    const gives = FOLDERS.some(
      (f) => PRIVILEGES[f.name]?.groups[g] !== undefined,
    );
    routes.push({
      id: `group:${g}`,
      kind: "group",
      name: g,
      folders: decided.map(chip),
      opensNothing: !gives,
      pending: saved !== undefined && !saved.groups.includes(g),
    });
  }
  return routes;
}

/** The folders a person can open, by level, in natural order. */
export function openFolders(d: readonly Decided[]) {
  const rw = d.filter((x) => x.level === "rw").map((x) => x.folder);
  const ro = d.filter((x) => x.level === "ro").map((x) => x.folder);
  return { rw, ro, all: [...rw, ...ro].sort() };
}

/** The answer's first sentence (redesign-users 3.1). */
export function opensSentence(name: string, d: readonly Decided[]): string {
  const { rw, ro, all } = openFolders(d);
  if (all.length === 0) {
    return `${name} cannot open any shared folder yet.`;
  }
  const count = `${String(all.length)} shared ${all.length === 1 ? "folder" : "folders"}`;
  if (all.length >= 5) {
    return `${name} can open ${count}: ${String(rw.length)} to read and change, ${String(ro.length)} to read only.`;
  }
  const parts = [
    rw.length > 0 ? `${listWords(rw)} to read and change` : "",
    ro.length > 0 ? `${listWords(ro)} to read only` : "",
  ].filter(Boolean);
  return `${name} can open ${count}: ${parts.join(", ")}.`;
}

/** "Photos, Music and 2 more" for the list's Can open column. */
export function canOpenWords(name: string, groups: readonly string[]) {
  const { all } = openFolders(decide(ownEntries(name), groups));
  return { count: all.length, words: someWords(all, 2) };
}

/** "Opens Photos and Music", for a group's row. */
export function groupOpensWords(group: string): string {
  const folders = FOLDERS.filter((f) => {
    const g = PRIVILEGES[f.name]?.groups[group];
    return g === "rw" || g === "ro";
  }).map((f) => f.name);
  return folders.length === 0
    ? "Opens no shared folder yet"
    : `Opens ${listWords(folders)}`;
}

export const personNamed = (name: string): LabPerson =>
  PEOPLE.find((p) => p.name === name) ?? (PEOPLE[0] as LabPerson);

export const warnedSystemGroups = (p: LabPerson) =>
  p.system.filter((g) => SYSTEM_GROUP_WORDS[g]?.warned === true);
