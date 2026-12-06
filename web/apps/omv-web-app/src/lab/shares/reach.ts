// SPDX-License-Identifier: GPL-3.0-or-later
// The shared folder prototypes' model of the reach picture (docs/design/redesign-shares.md 1), turned
// into the library's `ReachPicture` props with the words the prototypes show. The page will take the
// same words from its locale. Development only (UI-11).
import type {
  ReachPictureProps,
  ReachPictureWay,
  ReachWayState,
} from "@omv-webui/react-ui-components";

/** How a way in stands, in the prototypes' words. */
export type WayState =
  /** Shared this way and working. */
  | "on"
  /** Not shared this way. */
  | "off"
  /** Set up, but the service is off for the whole NAS. */
  | "nasOff"
  /** Set up, the service is on, and it is not running. */
  | "notRunning"
  /** Saved and not applied yet. */
  | "pending";

/** Where the storage → folder line breaks (phase-5-shares 0.3), or null. */
export type FolderBreak = "notMounted" | "gone" | "missing" | "file" | null;

export interface ReachModel {
  storage: { name: string; free: string | null };
  folder: string;
  smb: WayState;
  nfs: WayState;
  /** Who the NFS way lets in, under its word: "192.0.2.0/24". */
  nfsWho?: string;
  /** Who may open it, in the order the avatars show. */
  people: readonly string[];
  /** Under the count: "2 change, 1 reads". */
  peopleLine?: string;
  guest: boolean;
  broken?: FolderBreak;
  /** Access saved and not applied: the people's lines in the pending stroke. */
  accessPending?: boolean;
}

const STATE: Record<WayState, ReachWayState> = {
  on: "used",
  off: "notUsed",
  nasOff: "offForNas",
  notRunning: "notRunning",
  pending: "pending",
};

const BREAK_WORDS: Record<Exclude<FolderBreak, null>, readonly string[]> = {
  notMounted: ["Not", "mounted"],
  gone: ["Drive", "gone"],
  missing: ["Folder", "missing"],
  file: ["A file, not", "a folder"],
};

const WAY_WORDS: Partial<Record<WayState, readonly string[]>> = {
  nasOff: ["Off for the", "whole NAS"],
  notRunning: ["Not", "running"],
};

function way(label: string, state: WayState, who?: string): ReachPictureWay {
  return {
    label,
    state: STATE[state],
    line:
      state === "off"
        ? "Not shared"
        : state === "pending"
          ? "Not applied yet"
          : who,
    breakWords: WAY_WORDS[state],
  };
}

/** Initials for an avatar: the name's first two letters. */
export const initials = (name: string) => name.slice(0, 2);

export function reachProps(m: ReachModel): ReachPictureProps {
  const anyWay = m.smb !== "off" || m.nfs !== "off";
  const count = m.people.length;
  return {
    storage: {
      name: m.storage.name,
      line:
        m.storage.free === null
          ? "Free space unknown"
          : `${m.storage.free} free`,
      state: m.broken === "gone" ? "gone" : "present",
    },
    folder: {
      name: m.folder,
      line: anyWay ? undefined : "No computer can open it",
    },
    smb: way("Windows and Mac", m.smb),
    nfs: way("Linux, players", m.nfs, m.nfsWho),
    people: {
      avatars: m.people.map((p) => ({ id: p, initials: initials(p) })),
      label:
        count === 0
          ? m.guest
            ? "Anyone"
            : anyWay
              ? "Nobody yet"
              : "Nobody"
          : `${String(count)} ${count === 1 ? "person" : "people"}`,
      line: m.guest
        ? count === 0
          ? "on your network"
          : "and anyone on your network"
        : m.accessPending
          ? "Not applied yet"
          : m.peopleLine,
      guest: m.guest,
      nobody: count === 0 && !m.guest && anyWay,
      pending: m.accessPending,
    },
    folderBreak: m.broken ? BREAK_WORDS[m.broken] : undefined,
  };
}
