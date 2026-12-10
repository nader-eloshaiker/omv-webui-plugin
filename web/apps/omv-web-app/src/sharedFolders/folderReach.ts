// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's answer and its reach picture (redesign-shares 1, 3.1), worked out from the page's
// reads: which of 3.1's cases the folder is in, who can open it, how each way in stands, where the
// path breaks, and the library ReachPicture's props with the page's words. Pure; the words come in
// from the locale, so every case is tested with plain ones.
import type {
  NfsShareRow,
  SmbShareRow,
} from "@atrium-ui/react-api-omv/generated";
import type {
  ReachPictureProps,
  ReachPictureWay,
  ReachWayState,
} from "@atrium-ui/react-ui-components";
import { inertBidi } from "../format/isolate.ts";
import { entryClient } from "../services/nfsModel.ts";
import {
  anyoneHasAccess,
  effectiveAccess,
  entriesOf,
  type Access,
  type AccessModel,
} from "./accessModel.ts";
import type { FolderState, FolderTodo } from "./shareActions.ts";
import { guestMode, type SmbState } from "./smbModel.ts";

// ---- Who can open it ------------------------------------------------------------------------------

/** The people who can open it over the network as stored, guest access aside (0.4). */
export interface WhoCanOpen {
  /** Their names, in the grid's order. */
  names: string[];
  /** How many can change files, and how many can only read. */
  change: number;
  read: number;
}

/**
 * Every person's effective access: their own row and their groups', as stored or with the reader's
 * choices.
 */
export function whoCanOpen(
  model: AccessModel,
  choices: Readonly<Record<string, Access>> = {},
): WhoCanOpen {
  const names: string[] = [];
  let change = 0;
  let read = 0;
  for (const row of model.rows) {
    if (row.kind !== "user" || row.admin) {
      continue;
    }
    const access = effectiveAccess(row, model, choices);
    if (access === "none") {
      continue;
    }
    names.push(row.name);
    if (access === "rw") {
      change += 1;
    } else {
      read += 1;
    }
  }
  return { names, change, read };
}

// ---- Who the Linux entries let in -----------------------------------------------------------------

/** What 3.1's Linux clause says: one network or computer, any computer, or several entries. */
export type LinuxReach =
  | { kind: "network"; value: string }
  | { kind: "one"; value: string }
  | { kind: "any" }
  | { kind: "several" };

export function linuxReach(
  entries: readonly Pick<NfsShareRow, "client">[],
): LinuxReach | null {
  if (entries.length === 0) {
    return null;
  }
  const [only] = entries;
  if (entries.length > 1 || only === undefined) {
    return { kind: "several" };
  }
  const client = entryClient(only);
  switch (client.kind) {
    case "network":
      return { kind: "network", value: client.value };
    case "one":
      return { kind: "one", value: client.value };
    case "any":
    case "anyWithPassword":
      return { kind: "any" };
    case "classic":
      return { kind: "several" };
  }
}

// ---- The answer (3.1) -----------------------------------------------------------------------------

/** Why no computer can open it (0.3, old 2.4's causes). */
export type BrokenCause =
  "fsGone" | "notMounted" | "fsMissing" | "missing" | "notDir";

export type FolderAnswer =
  /** Critical: "No computer can open it: …" */
  | { kind: "broken"; cause: BrokenCause }
  /** Unknown: a status this interface does not know. */
  | { kind: "unknown"; code: string }
  /** Critical: Windows and Mac sharing is on and not running. */
  | { kind: "smbDown" }
  /** Set up for Windows and Mac, sharing off for the whole NAS. */
  | { kind: "smbOff"; linux: LinuxReach | null }
  /** Guest access on: anyone on the network, without a password. */
  | { kind: "guests"; linux: LinuxReach | null }
  /** Warning: shared, guest access off, and nobody may open it (set elsewhere). */
  | { kind: "nobody" }
  /** OK: Windows and Mac computers can open it; `who` null while the people are read. */
  | { kind: "shared"; who: WhoCanOpen | null; linux: LinuxReach | null }
  /** OK: only Linux computers can open it. */
  | { kind: "linuxOnly"; linux: LinuxReach }
  /** OK: not shared yet. */
  | { kind: "notShared" };

export function folderAnswer(input: {
  state: FolderState;
  todo: FolderTodo | null;
  /** The folder's share as read; undefined when it has none. */
  share: SmbShareRow | undefined;
  smb: SmbState;
  /** The stored access entries (the folder's row). */
  privileges: Parameters<typeof entriesOf>[0];
  /** The access join, when the people and groups are read. */
  model: AccessModel | undefined;
  entries: readonly NfsShareRow[];
}): FolderAnswer {
  const { state, todo, share } = input;
  if (state.pill === "unknown") {
    return { kind: "unknown", code: state.code };
  }
  if (state.pill === "critical") {
    const cause: BrokenCause =
      todo === "fsGone" ||
      todo === "notMounted" ||
      todo === "missing" ||
      todo === "notDir"
        ? todo
        : state.reason === "fsMissing"
          ? "fsMissing"
          : state.reason === "ENOTDIR"
            ? "notDir"
            : state.reason === "ENOENT_DB_MNTENT"
              ? "fsGone"
              : state.reason === "ENOENT"
                ? "missing"
                : "notMounted";
    return { kind: "broken", cause };
  }
  const linux = linuxReach(input.entries);
  const smbShared = share !== undefined && share.enable;
  if (smbShared) {
    if (input.smb.kind === "down") {
      return { kind: "smbDown" };
    }
    if (input.smb.kind === "off") {
      return { kind: "smbOff", linux };
    }
    if (guestMode(share.guest) !== "no") {
      return { kind: "guests", linux };
    }
    if (!anyoneHasAccess(entriesOf(input.privileges))) {
      return { kind: "nobody" };
    }
    return {
      kind: "shared",
      who: input.model === undefined ? null : whoCanOpen(input.model),
      linux,
    };
  }
  return linux === null ? { kind: "notShared" } : { kind: "linuxOnly", linux };
}

/** The answer's status: its icon and word. */
export function answerStatus(
  answer: FolderAnswer,
): "ok" | "warning" | "critical" | "unknown" {
  switch (answer.kind) {
    case "broken":
    case "smbDown":
      return "critical";
    case "unknown":
    case "smbOff":
      return "unknown";
    case "nobody":
      return "warning";
    default:
      return "ok";
  }
}

// ---- The reach picture (1) ------------------------------------------------------------------------

/** How a way in stands, in the page's terms. */
export type WayState = "on" | "off" | "nasOff" | "notRunning" | "pending";

/** Where the storage → folder line breaks. */
export type FolderBreak = "notMounted" | "gone" | "missing" | "file";

export const breakOf = (answer: FolderAnswer): FolderBreak | null => {
  if (answer.kind === "unknown") {
    return "missing";
  }
  if (answer.kind !== "broken") {
    return null;
  }
  switch (answer.cause) {
    case "notMounted":
      return "notMounted";
    case "fsGone":
    case "fsMissing":
      return "gone";
    case "missing":
      return "missing";
    case "notDir":
      return "file";
  }
};

/** The Windows and Mac way: as stored, with the service's state and the session's pending mark. */
export function smbWay(
  share: SmbShareRow | undefined,
  smb: SmbState,
  pending: boolean,
): WayState {
  if (share === undefined || !share.enable) {
    return pending ? "pending" : "off";
  }
  if (smb.kind === "off") {
    return "nasOff";
  }
  if (smb.kind === "down") {
    return "notRunning";
  }
  return pending ? "pending" : "on";
}

/** The Linux way: its entries, NFS for the NAS, and the session's pending mark. */
export function nfsWay(
  entries: number,
  nfsOn: boolean | undefined,
  pending: boolean,
): WayState {
  if (entries === 0) {
    return pending ? "pending" : "off";
  }
  if (pending) {
    return "pending";
  }
  return nfsOn === false ? "nasOff" : "on";
}

/** The words the picture says; the page takes them from its locale. */
export interface ReachWords {
  /** "1.4 TiB free" */
  free: (free: string) => string;
  freeUnknown: string;
  /** Under the folder when no way is used: "No computer can open it". */
  noComputer: string;
  smb: string;
  nfs: string;
  notShared: string;
  notApplied: string;
  offForNas: readonly string[];
  notRunning: readonly string[];
  breaks: Record<FolderBreak, readonly string[]>;
  /** "3 people", "1 person". */
  people: (count: number) => string;
  /** "2 change, 1 reads". */
  peopleLine: (change: number, read: number) => string;
  anyone: string;
  nobodyYet: string;
  nobody: string;
  /** "on your network" (guests only) and "and anyone on your network" (people and guests). */
  onYourNetwork: string;
  andAnyone: string;
}

export interface ReachModel {
  storage: { name: string; free: string | null };
  folder: string;
  smb: WayState;
  nfs: WayState;
  /** Under the Linux way: "192.0.2.0/24". */
  nfsWho?: string;
  /** People who may open it, in the order the avatars show. */
  who: WhoCanOpen | null;
  guest: boolean;
  broken: FolderBreak | null;
  /** Access saved and not applied: the people's lines in the pending stroke. */
  accessPending: boolean;
}

const STATE: Record<WayState, ReachWayState> = {
  on: "used",
  off: "notUsed",
  nasOff: "offForNas",
  notRunning: "notRunning",
  pending: "pending",
};

/** An avatar's initials: the name's first two letters, by code point. */
export const initials = (name: string): string =>
  Array.from(name).slice(0, 2).join("");

function way(
  label: string,
  state: WayState,
  words: ReachWords,
  who?: string,
): ReachPictureWay {
  return {
    label,
    state: STATE[state],
    line:
      state === "off"
        ? words.notShared
        : state === "pending"
          ? words.notApplied
          : who,
    breakWords:
      state === "nasOff"
        ? words.offForNas
        : state === "notRunning"
          ? words.notRunning
          : undefined,
  };
}

export function reachProps(
  m: ReachModel,
  words: ReachWords,
): ReachPictureProps {
  const anyWay = m.smb !== "off" || m.nfs !== "off";
  const names = m.who?.names ?? [];
  const count = names.length;
  return {
    storage: {
      name: m.storage.name,
      line:
        m.storage.free === null
          ? words.freeUnknown
          : words.free(m.storage.free),
      state: m.broken === "gone" ? "gone" : "present",
    },
    folder: {
      name: m.folder,
      line: anyWay ? undefined : words.noComputer,
    },
    // Shared with Windows and Mac and the service running: files pass that way now (a state, so its
    // route moves while it holds, as the SMB page's cable does).
    smb: { ...way(words.smb, m.smb, words), flowing: m.smb === "on" },
    nfs: way(words.nfs, m.nfs, words, m.nfsWho),
    people: {
      avatars: names.map((name) => ({
        id: name,
        initials: initials(inertBidi(name)),
      })),
      label:
        count === 0
          ? m.guest
            ? words.anyone
            : m.smb !== "off"
              ? words.nobodyYet
              : words.nobody
          : words.people(count),
      line: m.guest
        ? count === 0
          ? words.onYourNetwork
          : words.andAnyone
        : m.accessPending
          ? words.notApplied
          : count === 0 || m.who === null
            ? undefined
            : words.peopleLine(m.who.change, m.who.read),
      guest: m.guest,
      nobody: count === 0 && !m.guest && m.smb !== "off",
      pending: m.accessPending,
    },
    folderBreak: m.broken === null ? undefined : words.breaks[m.broken],
    // `who` is null until the people and groups have answered: avatars arriving with it are data,
    // and only a person given access afterwards pops in (even the first, on a folder that had nobody).
    peopleRead: m.who !== null,
  };
}
