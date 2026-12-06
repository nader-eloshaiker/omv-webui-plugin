// SPDX-License-Identifier: GPL-3.0-or-later
// The home folders prototype's shared folders by drive (docs/design/redesign-users.md 8; users 12.4).
// Development only (UI-11): the page takes these from ShareMgmt.getList and FileSystemMgmt.getList,
// with 12.4's rules deciding which folders may hold home folders.

import { DATA_DRIVE, FOLDERS, type LabDrive } from "./groupData.ts";

export const HOMES = "Homes";

export const BACKUP_DRIVE: LabDrive = {
  name: "Backup drive",
  type: "EXT4",
  free: "3.1 TiB",
  size: "3.6 TiB",
  used: 0.14,
  freeTiB: 3.1,
};

export interface HomeChoice {
  name: string;
  /** Its description, or "". */
  line: string;
}

export interface HomeDrive {
  drive: LabDrive;
  folders: readonly HomeChoice[];
}

const byName = (a: HomeChoice, b: HomeChoice) => a.name.localeCompare(b.name);

/** The folders that may hold home folders, by drive, the drive with the most free space first (8). */
export const HOME_DRIVES: readonly HomeDrive[] = [
  {
    drive: DATA_DRIVE,
    folders: [
      { name: HOMES, line: "" },
      ...FOLDERS.map((f) => ({ name: f.name, line: f.line })),
    ].sort(byName),
  },
  {
    drive: BACKUP_DRIVE,
    folders: [{ name: "Backups", line: "Copies of the laptops" }],
  },
].sort((a, b) => b.drive.freeTiB - a.drive.freeTiB);

/** The rest, with 12.4's reason for each. */
export const CANNOT_HOLD: readonly { name: string; why: string }[] = [
  { name: "Media", why: "It is the whole file system Media drive." },
  { name: "system-share", why: "On the system drive." },
];

/** The drive a folder that may hold home folders is on. */
export const driveOf = (folder: string): LabDrive =>
  HOME_DRIVES.find((d) => d.folders.some((f) => f.name === folder))?.drive ??
  DATA_DRIVE;
