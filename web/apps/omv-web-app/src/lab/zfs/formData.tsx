// SPDX-License-Identifier: GPL-3.0-or-later
// What the three ZFS form prototypes share as data and words (docs/design/redesign-zfs.md 4, 6, 7): the
// mock's disks, the layouts as the create form offers them, the drive cards and the run's words.
// Development only (UI-11). The words are written here in English, as the other prototypes' are; the
// real pages take them from the catalogue. Every value is drawn as text (UI-2). The figures stand for
// the reads phase-5-zfs names: the disks from DiskMgmt.getList and Zfs.getEmptyCandidates, a pool's
// space from Zfs.listPools (its own folder's used + available).
import { DrivePicture, type IconName } from "@omv-webui/react-ui-components";
import type {
  DriveGroup,
  DriveOption,
} from "../../components/molecules/DriveCards.tsx";
import type { CreateLayout } from "../../zfs/zfsModel.ts";
import { bytes, GiB, TiB } from "./words.tsx";

// ─── The mock's disks ─────────────────────────────────────────────────────────────────────────────

/** A 4 TB disk, as the kernel counts it: "3.6 TiB". */
const FOUR_TB = 4_000_787_030_016;
const EIGHT_TB = 8_001_563_222_016;
const TWO_TB = 2_000_398_934_016;

export interface ZfsLabDisk {
  /** "sdb": the short name the summary and the buttons use. */
  id: string;
  size: number;
  model: string;
  serial: string;
  /** What is on it now: offered under "Holds something: erased if you choose it". */
  holds?: { name: string; type: string; size: number };
}

const RED = "WDC WD40EFRX";

export const SDB: ZfsLabDisk = {
  id: "sdb",
  size: FOUR_TB,
  model: RED,
  serial: "EXAMPLE-SERIAL-0003",
};
export const SDC: ZfsLabDisk = {
  id: "sdc",
  size: FOUR_TB,
  model: RED,
  serial: "EXAMPLE-SERIAL-0004",
};
export const SDD: ZfsLabDisk = {
  id: "sdd",
  size: FOUR_TB,
  model: RED,
  serial: "EXAMPLE-SERIAL-0005",
};
export const SDE_HOLDS: ZfsLabDisk = {
  id: "sde",
  size: EIGHT_TB,
  model: "WDC WD80EFZX",
  serial: "EXAMPLE-SERIAL-0006",
  holds: { name: "old-pc", type: "NTFS", size: EIGHT_TB },
};

/** A disk that is not offered, and why (phase-5-zfs 0.8). */
export interface ZfsLabBlocked {
  id: string;
  size: number;
  kind: IconName;
  /** "hard disk", "SSD". */
  kindWord: string;
  reason: string;
}

export const SYSTEM_DISK: ZfsLabBlocked = {
  id: "sda",
  size: 120 * GiB,
  kind: "disk-ssd",
  kindWord: "SSD",
  reason:
    "openmediavault is installed on it, so it cannot be erased or put in a pool.",
};
export const USB_DISK: ZfsLabBlocked = {
  id: "sdf",
  size: FOUR_TB,
  kind: "disk-usb",
  kindWord: "hard disk",
  reason:
    "It is connected by USB. The ZFS plugin does not use USB disks, because a USB connection can drop and damage the pool.",
};
export const SMALL_DISK: ZfsLabBlocked = {
  id: "sdg",
  size: TWO_TB,
  kind: "disk-hdd",
  kindWord: "hard disk",
  reason:
    "It is smaller than the disk it would replace (3.6 TiB). A replacement must be at least as large.",
};

/** The pools already on the NAS: the create form's name must differ from each. */
export const EXISTING_POOLS = ["tank"] as const;

/** The first free of pool1, pool2… (redesign-zfs 4, question 3; 9.1). */
export function firstFreePoolName(existing: readonly string[]): string {
  const taken = new Set(existing.map((p) => p.toLowerCase()));
  let n = 1;
  while (taken.has(`pool${String(n)}`)) {
    n += 1;
  }
  return `pool${String(n)}`;
}

// ─── tank, for Add a file system ──────────────────────────────────────────────────────────────────

/** tank's file systems by their `used`, and its own folder's own files; free is what is left. */
export const TANK = {
  name: "tank",
  parts: [
    { name: "media", used: 340 * GiB },
    { name: "backup", used: 520 * GiB },
  ],
  ownFolder: 1 * GiB,
  free: 6.8 * TiB,
  compression: "on (LZ4)",
} as const;

export const TANK_TOTAL =
  TANK.parts.reduce((sum, p) => sum + p.used, 0) + TANK.ownFolder + TANK.free;

// ─── Words ────────────────────────────────────────────────────────────────────────────────────────

/** "sdb", "sdb and sdc", "sdb, sdc and sdd". */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;
}

export const disksWord = (count: number): string =>
  count === 1 ? "1 disk" : `${String(count)} disks`;

/** The layouts as the create form offers them (phase-5-zfs 3.2), the plain name first. */
export const CREATE_WORDS: Record<
  CreateLayout,
  {
    title: string;
    /** The RAID-Z number, small after the title. */
    term?: string;
    /** The picture's band: "Erased, then joined" and this. */
    band: string;
    /** In the summary and the end: "a mirror", "double parity (RAID-Z2)". */
    noun: string;
  }
> = {
  mirror: { title: "Mirror", band: "as a mirror", noun: "a mirror" },
  raidz1: {
    title: "Parity",
    term: "RAID-Z1",
    band: "with parity",
    noun: "parity (RAID-Z1)",
  },
  raidz2: {
    title: "Double parity",
    term: "RAID-Z2",
    band: "with double parity",
    noun: "double parity (RAID-Z2)",
  },
  raidz3: {
    title: "Triple parity",
    term: "RAID-Z3",
    band: "with triple parity",
    noun: "triple parity (RAID-Z3)",
  },
  basic: {
    title: "Stripe, no protection",
    band: "as a stripe",
    noun: "a stripe",
  },
};

/** The run's step states in words, as Add storage's. */
export const STATE_WORDS = {
  waiting: "Waiting",
  running: "Running",
  done: "Succeeded",
  failed: "Failed",
} as const;

// ─── Drive cards ──────────────────────────────────────────────────────────────────────────────────

export const diskTitle = (disk: ZfsLabDisk): string =>
  `${disk.id}, ${bytes(disk.size)} hard disk`;

function driveOption(disk: ZfsLabDisk): DriveOption {
  return {
    value: disk.id,
    picture: <DrivePicture kind="hdd" size="tile" />,
    size: bytes(disk.size),
    kind: "hard disk",
    line: disk.model,
    device: `/dev/${disk.id}`,
    serial: `Serial number ${disk.serial}`,
    notes: disk.holds
      ? [
          {
            id: "holds",
            text: `Holds the file system ${disk.holds.name} (${disk.holds.type}, ${bytes(disk.holds.size)}), not used on this NAS.`,
          },
        ]
      : undefined,
  };
}

/** The offered disks in phase-5-zfs 0.8's groups: empty first, then those that hold something. */
export function driveGroups(offered: readonly ZfsLabDisk[]): DriveGroup[] {
  const groups: DriveGroup[] = [
    {
      id: "empty",
      heading: "Empty",
      options: offered.filter((d) => !d.holds).map(driveOption),
    },
    {
      id: "reuse",
      heading: "Holds something: erased if you choose it",
      options: offered.filter((d) => d.holds).map(driveOption),
    },
  ];
  return groups.filter((g) => g.options.length > 0);
}
