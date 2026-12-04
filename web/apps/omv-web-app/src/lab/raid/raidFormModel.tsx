// SPDX-License-Identifier: GPL-3.0-or-later
// What the two RAID form prototypes share as data (docs/design/redesign-raid.md 4, 5): the mock's
// disks, the levels' words and the drive cards built from them. Development only (UI-11). The words
// are written here in English, as the other prototypes' are; the real pages take them from the
// catalogue. Every value is drawn as text (UI-2).
import { DrivePicture, type IconName } from "@omv-webui/react-ui-components";
import type {
  DriveGroup,
  DriveOption,
} from "../../components/molecules/DriveCards.tsx";
import type { CreateLevel, KnownLevel } from "../../raid/raidModel.ts";

// ─── The mock's disks ─────────────────────────────────────────────────────────────────────────────

export interface LabDisk {
  /** "sdb": the short name the summary and the buttons use. */
  id: string;
  sizeGiB: number;
  model: string;
  serial: string;
  /** What is on it now: it is offered under "Holds something: erased if you choose it". */
  holds?: { name: string; type: string; sizeGiB: number };
}

const MODEL = "VMware Virtual SATA Hard Drive";

export const SDB: LabDisk = {
  id: "sdb",
  sizeGiB: 8,
  model: MODEL,
  serial: "EXAMPLE-SERIAL-0003",
};
export const SDC: LabDisk = {
  id: "sdc",
  sizeGiB: 8,
  model: MODEL,
  serial: "EXAMPLE-SERIAL-0004",
};
export const SDD_EMPTY: LabDisk = {
  id: "sdd",
  sizeGiB: 8,
  model: MODEL,
  serial: "EXAMPLE-SERIAL-0005",
};
export const SDD_HOLDS: LabDisk = {
  ...SDD_EMPTY,
  holds: { name: "old-pc", type: "NTFS", sizeGiB: 8 },
};
export const SDE: LabDisk = {
  id: "sde",
  sizeGiB: 8,
  model: MODEL,
  serial: "EXAMPLE-SERIAL-0006",
};

/** A disk that is not offered, and why (RAID design 0.7). */
export interface LabBlocked {
  id: string;
  sizeGiB: number;
  kind: IconName;
  reason: string;
}

export const SYSTEM_DISK: LabBlocked = {
  id: "sda",
  sizeGiB: 16,
  kind: "disk-hdd",
  reason:
    "openmediavault is installed on it, so it cannot be erased or put in an array.",
};
export const USB_DISK: LabBlocked = {
  id: "sdf",
  sizeGiB: 8,
  kind: "disk-hdd",
  reason:
    "It is connected by USB. The RAID plugin does not use USB disks, because a USB connection can drop and break the array.",
};
export const SMALL_DISK: LabBlocked = {
  id: "sdf",
  sizeGiB: 4,
  kind: "disk-hdd",
  reason:
    "It is smaller than the array's disks (8.0 GiB). A disk added to an array must be at least as large as the smallest one.",
};

// ─── Words ────────────────────────────────────────────────────────────────────────────────────────

export const size = (gib: number): string => `${gib.toFixed(1)} GiB`;

/** "sdb", "sdb and sdc", "sdb, sdc and sdd". */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;
}

/** The levels the create form offers, as the person reads them (RAID design 0.4, 3.2). */
export const LEVEL: Record<
  CreateLevel,
  {
    known: KnownLevel;
    title: string;
    term: string;
    /** The picture's band: "Erased, then combined" + this. */
    band: string;
    /** In the summary and the button: "parity array". */
    noun: string;
  }
> = {
  mirror: {
    known: "raid1",
    title: "Mirror",
    term: "RAID1",
    band: "as a mirror",
    noun: "mirror",
  },
  raid5: {
    known: "raid5",
    title: "Parity",
    term: "RAID5",
    band: "with parity",
    noun: "parity array",
  },
  raid6: {
    known: "raid6",
    title: "Double parity",
    term: "RAID6",
    band: "with double parity",
    noun: "double parity array",
  },
  raid10: {
    known: "raid10",
    title: "Mirror and stripe",
    term: "RAID10",
    band: "as a mirror and stripe",
    noun: "mirror and stripe array",
  },
  stripe: {
    known: "raid0",
    title: "Stripe, no protection",
    term: "RAID0",
    band: "as a stripe",
    noun: "stripe",
  },
};

export const disksWord = (count: number): string =>
  count === 1 ? "1 disk" : `${String(count)} disks`;

// ─── Drive cards ──────────────────────────────────────────────────────────────────────────────────

function driveOption(disk: LabDisk): DriveOption {
  return {
    value: disk.id,
    picture: <DrivePicture kind="hdd" size="tile" />,
    size: size(disk.sizeGiB),
    kind: "hard disk",
    line: disk.model,
    device: `/dev/${disk.id}`,
    serial: `Serial number ${disk.serial}`,
    notes: disk.holds
      ? [
          {
            id: "holds",
            text: `Holds the file system ${disk.holds.name} (${disk.holds.type}, ${size(disk.holds.sizeGiB)}), not used on this NAS.`,
          },
        ]
      : undefined,
  };
}

/** The offered disks in RAID design 0.7's groups: empty first, then those that hold something. */
export function driveGroups(offered: readonly LabDisk[]): DriveGroup[] {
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

/** The run's step states in words, as Add storage's. */
export const STATE_WORDS = {
  waiting: "Waiting",
  running: "Running",
  done: "Succeeded",
  failed: "Failed",
} as const;
