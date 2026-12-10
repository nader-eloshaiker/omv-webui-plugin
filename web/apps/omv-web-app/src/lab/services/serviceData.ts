// SPDX-License-Identifier: GPL-3.0-or-later
// The NAS the service prototypes stand on (redesign-services 3 to 6): documentation values only, host
// `nas`, the network 192.0.2.0/24, people alex, sam, robin and lee (AGENTS rule 2). Each figure names
// the read it would come from in the page: SMB.getSettings and getShareList, NFS.getSettings and
// getShareList, Rsyncd.getSettings and getModuleList, SSH.get, the SSH group's members from
// UserMgmt.getGroup, Services.getStatus and ShareMgmt.getList. Development only (UI-11).

export const HOST = "nas";
export const HOME_RANGE = "192.0.2.0/24";

// ---- Windows and Mac sharing (3) ----------------------------------------------------------------

export interface SmbFolder {
  name: string;
  line: string;
  /** Who can open it, as the folder's access says it (shares 7.2). */
  who: string;
  whoTone?: "warning";
  /** The share's recycle bin, or null when it is off. */
  recycle: string | null;
}

export const SMB_FOLDERS: readonly SmbFolder[] = [
  {
    name: "Photos",
    line: "Family pictures",
    who: "3 people",
    recycle: "Keeps 30 days",
  },
  { name: "Music", line: "On Data drive", who: "Everyone", recycle: null },
  {
    name: "Films",
    line: "Films for the living room",
    who: "2 people",
    recycle: "Keeps until emptied",
  },
  {
    name: "Public",
    line: "For visitors",
    who: "Anyone on your network",
    whoTone: "warning",
    recycle: null,
  },
];

/** The shared folders not yet shared with Windows and Mac computers, with where they are kept. */
export const SMB_NOT_SHARED = [
  { name: "Media", storage: "On Media drive, 2.1 TiB free" },
  { name: "Backup", storage: "On Data drive, 1.4 TiB free" },
] as const;

// ---- Linux sharing (4) ------------------------------------------------------------------------

export type Reach = "network" | "one" | "any" | "classic";

export interface NfsEntry {
  id: string;
  reach: Reach;
  /** The stored `client`: an address, a network, `*`, or a classic value. */
  who: string;
  rw: boolean;
  /** Other NFS options set in the classic interface, when they differ from the default. */
  options?: string;
  /** `no_root_squash` among them: the other computer's administrator acts as the NAS's. */
  rootSquashOff?: boolean;
}

export interface NfsFolder {
  name: string;
  line: string;
  entries: readonly NfsEntry[];
}

export const NFS_FOLDERS: readonly NfsFolder[] = [
  {
    name: "Backup",
    line: "On Data drive",
    entries: [{ id: "b1", reach: "any", who: "*", rw: true }],
  },
  {
    name: "Films",
    line: "Films for the living room",
    entries: [
      {
        id: "f1",
        reach: "classic",
        who: "*.example.org",
        rw: false,
        options: "subtree_check,insecure,no_root_squash",
        rootSquashOff: true,
      },
    ],
  },
  {
    name: "Media",
    line: "On Media drive",
    entries: [
      { id: "m1", reach: "network", who: HOME_RANGE, rw: false },
      { id: "m2", reach: "one", who: "192.0.2.10", rw: true },
    ],
  },
];

export const NFS_NOT_SHARED = [
  { name: "Photos", storage: "On Data drive, 1.4 TiB free" },
  { name: "Music", storage: "On Data drive, 1.4 TiB free" },
  {
    name: "Scans",
    storage: "On Data drive",
    refused: "Its folder on the disk has a space in its name.",
  },
] as const;

// ---- The rsync server (5) ---------------------------------------------------------------------

export interface RsyncModule {
  name: string;
  line: string;
  may: "from" | "both";
  /** The rsync sign-in's name, or null when none is asked. */
  signIn: string | null;
  /** Who may connect, 0.4's words; `warn` for any computer without a sign-in. */
  who: string;
  whoWarn?: boolean;
}

export const RSYNC_MODULES: readonly RsyncModule[] = [
  {
    name: "Backup",
    line: "On Data drive",
    may: "both",
    signIn: "backup",
    who: "Any computer with the name and password",
  },
  {
    name: "Media",
    line: "On Media drive",
    may: "from",
    signIn: null,
    who: "Only 192.0.2.10",
  },
];

export const RSYNC_NOT_OFFERED = [
  { name: "Photos", storage: "On Data drive, 1.4 TiB free" },
  { name: "Music", storage: "On Data drive, 1.4 TiB free" },
  { name: "Films", storage: "On Data drive, 1.4 TiB free" },
] as const;

// ---- SSH (6) ----------------------------------------------------------------------------------

export interface SshPerson {
  name: string;
  line: string;
}

export const SSH_GROUP: readonly SshPerson[] = [
  { name: "lee", line: "Lee at work, an administrator" },
  { name: "alex", line: "Alex at home" },
];
