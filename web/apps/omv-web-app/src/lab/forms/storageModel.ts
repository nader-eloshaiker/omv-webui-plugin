// SPDX-License-Identifier: GPL-3.0-or-later
// The Add storage prototype's model (docs/design/redesign-add-storage.md 1): development only
// (UI-11). Lab fixtures shaped like the mock's scenario `fsReuse` (src/mocks/fsScenarios.ts) plus a
// RAID array as in `fsRaid`, and the pure logic the form derives from its answers: which ways of
// combining are available, the estimated space, the problems a press of the primary finds, the
// consequence sentences, the typed confirmation and the run's steps. Nothing here reaches the
// backend; the lab never writes (UI-4).
//
// Where each figure would come from (style guide 10, rule 17): devices, kinds of disk, sizes, models
// and serial numbers from `DiskMgmt.getList` and the drive-kind store; what a disk holds from
// `FileSystemMgmt.enumerateFilesystems`; the array from `MdMgmt.enumerateDevices`; which devices are
// offered from `FileSystemMgmt.getCandidatesBg` with the disk-use model (phase-5 6.3). The space a new
// file system gives is an estimate made in the browser and said with "about" (phase-5 D18).
import type { DrivePictureShape } from "@atrium-ui/react-ui-components";
import { listWords, type Sentence } from "./model.ts";

// ─── Fixtures ─────────────────────────────────────────────────────────────────────────────────

export type DeviceGroup = "empty" | "raid" | "reuse";

export interface StorageDevice {
  /** The device's name without /dev/: "sdb". */
  id: string;
  group: DeviceGroup;
  /** The disk's kind from the drive-kind store; `disk` when it was never set; `raid` for an array. */
  kind: DrivePictureShape | "raid";
  sizeGiB: number;
  model?: string;
  serial?: string;
  /** What is on it now, for "Holds something". */
  holds?: { name: string; type: string; sizeGiB: number };
  /** For a RAID array: its level in words and its member disks. */
  raid?: { level: string; members: string[] };
}

/** A disk that cannot be used, with the disks slice's blocker sentence (phase-5 6.3). */
export interface BlockedDevice {
  id: string;
  kind: DrivePictureShape;
  sizeGiB: number;
  model: string;
  reason: string;
}

const VM_DISK = "VMware Virtual SATA Hard Drive";

/** What the form offers, in phase-5 6.3's order of groups. sdd is the old SSD from the laptop. */
export const OFFERED: readonly StorageDevice[] = [
  {
    id: "sdb",
    group: "empty",
    kind: "hdd",
    sizeGiB: 8,
    model: VM_DISK,
    serial: "EXAMPLE-SERIAL-0003",
  },
  {
    id: "sdc",
    group: "empty",
    kind: "hdd",
    sizeGiB: 8,
    model: VM_DISK,
    serial: "EXAMPLE-SERIAL-0004",
  },
  {
    id: "md0",
    group: "raid",
    kind: "raid",
    sizeGiB: 8,
    raid: { level: "Mirror", members: ["sde", "sdf"] },
  },
  {
    id: "sdd",
    group: "reuse",
    kind: "ssd",
    sizeGiB: 8,
    model: "Virtual SATA SSD",
    serial: "EXAMPLE-SERIAL-0005",
    holds: { name: "old-pc", type: "NTFS", sizeGiB: 8 },
  },
];

const SYSTEM: BlockedDevice = {
  id: "nvme0n1",
  kind: "nvme",
  sizeGiB: 20,
  model: "VMware Virtual NVMe Disk",
  reason:
    "This is the system disk: openmediavault runs from it, so it cannot hold new storage.",
};
const DATA: BlockedDevice = {
  id: "sda",
  kind: "hdd",
  sizeGiB: 8,
  model: VM_DISK,
  reason: "It holds the file system Data, which is in use.",
};

/** The disks that cannot be used. The array's two members are listed, so every disk is accounted for. */
export const BLOCKED: readonly BlockedDevice[] = [
  SYSTEM,
  DATA,
  {
    id: "sde",
    kind: "hdd",
    sizeGiB: 8,
    model: VM_DISK,
    reason: "It is part of the RAID array md0, which is offered above.",
  },
  {
    id: "sdf",
    kind: "hdd",
    sizeGiB: 8,
    model: VM_DISK,
    reason: "It is part of the RAID array md0, which is offered above.",
  },
];

/** "Nothing can be used": a NAS with only its system disk and the disk that holds Data. */
export const BLOCKED_ALONE: readonly BlockedDevice[] = [SYSTEM, DATA];

// ─── Words ────────────────────────────────────────────────────────────────────────────────────

const NBSP = " ";

/** One decimal, binary units, a non-breaking space before the unit. */
export function size(gib: number): string {
  return `${gib.toFixed(1)}${NBSP}GiB`;
}

export function kindWords(kind: StorageDevice["kind"]): string {
  switch (kind) {
    case "hdd":
      return "hard disk";
    case "ssd":
      return "SSD";
    case "nvme":
      return "NVMe SSD";
    case "raid":
      return "RAID array";
    case "disk":
      return "disk";
  }
}

/** "a" or "an" before a figure, by how it is said: an 8.0, an 11, an 18; a 20, a 4.0. */
export function article(figure: string): "a" | "an" {
  return /^(8|11|18)(\D|$)/u.test(figure) ? "an" : "a";
}

/** "sdd, an 8.0 GiB SSD": the device as the confirmation names it (phase-5 6.5). */
export function deviceTitle(device: StorageDevice): string {
  const figure = size(device.sizeGiB);
  return `${device.id}, ${article(figure)} ${figure} ${kindWords(device.kind)}`;
}

// ─── The form ─────────────────────────────────────────────────────────────────────────────────

export type Mode = "one" | "several";
export type Way = "raid1" | "raid10" | "raid0" | "single";
export type Format = "ext4" | "xfs" | "btrfs" | "f2fs";

/** The ways in phase-5 7.1's order; the mirror is recommended (P3). */
export const WAYS: readonly Way[] = ["raid1", "raid10", "raid0", "single"];

export const WAY: Record<
  Way,
  {
    title: string;
    term: string;
    /** The way after "Makes new storage": "as a mirror". */
    as: string;
    /** What one failing disk does, and whether that is a loss. */
    fails: string;
    loses: boolean;
  }
> = {
  raid1: {
    title: "Mirror",
    term: "RAID1",
    as: "as a mirror",
    fails: "Keeps working if a disk fails.",
    loses: false,
  },
  raid10: {
    title: "Mirror and stripe",
    term: "RAID10",
    as: "as a mirror and stripe",
    fails: "Keeps working if a disk fails.",
    loses: false,
  },
  raid0: {
    title: "Stripe",
    term: "RAID0",
    as: "as a stripe",
    fails: "One failing disk loses everything.",
    loses: true,
  },
  single: {
    title: "Join",
    term: "single",
    as: "by joining them",
    fails: "One failing disk loses its files, and the rest may not open.",
    loses: true,
  },
};

export const FORMAT: Record<
  Format,
  { title: string; term?: string; line: string }
> = {
  ext4: {
    title: "Standard",
    term: "EXT4",
    line: "Works well for almost everything. This is what most NAS owners use.",
  },
  xfs: {
    title: "XFS",
    line: "Good for very large files, such as video. It can be made bigger later, but not smaller.",
  },
  btrfs: {
    title: "BTRFS",
    line: "Can keep snapshots of earlier versions of your files. Snapshots are managed in the classic interface.",
  },
  f2fs: {
    title: "F2FS",
    line: "Made for flash cards and USB sticks. Not for hard disks.",
  },
};

export function formatName(format: Format): string {
  const f = FORMAT[format];
  return f.term ? `${f.title} (${f.term})` : f.title;
}

/** The warning levels of the classic mount form (phase-5 2.6); 0 never warns. */
export const LEVELS = [0, 50, 75, 80, 85, 90, 95] as const;
export const DEFAULT_LEVEL = 85;

export interface StorageForm {
  mode: Mode;
  /** The device chosen for one disk. */
  one: string | null;
  /** The disks ticked for several, in the order they are listed. */
  several: string[];
  way: Way;
  format: Format;
  tags: string;
  level: number;
}

export function initialStorage(offered: readonly StorageDevice[]): StorageForm {
  return {
    mode: "one",
    // One offered device is chosen; with more, nothing is (phase-5 6.4).
    one: offered.length === 1 ? (offered[0]?.id ?? null) : null,
    several: [],
    way: "raid1",
    format: "ext4",
    tags: "",
    level: DEFAULT_LEVEL,
  };
}

/** Several disks combine only disks, never an array (phase-5 7.1). */
export function combinable(offered: readonly StorageDevice[]): StorageDevice[] {
  return offered.filter((d) => d.group !== "raid");
}

export function chosenDevices(
  form: StorageForm,
  offered: readonly StorageDevice[],
): StorageDevice[] {
  if (form.mode === "one") {
    const device = offered.find((d) => d.id === form.one);
    return device ? [device] : [];
  }
  // In the order they are listed, which is the order the confirmation types them.
  return combinable(offered).filter((d) => form.several.includes(d.id));
}

/** "More options: 1 changed": the tags and the warning level against their defaults. */
export function changedOptions(form: StorageForm): number {
  return Number(form.tags.trim() !== "") + Number(form.level !== DEFAULT_LEVEL);
}

export const minDisks = (way: Way): number => (way === "raid10" ? 4 : 2);

/** About how much the combined disks give (phase-5 7.1): the app's own formula. */
export function usableGiB(sizes: readonly number[], way: Way): number {
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const largest = sizes.reduce((max, s) => Math.max(max, s), 0);
  switch (way) {
    case "raid1":
    case "raid10":
      return Math.min(total / 2, total - largest);
    case "raid0":
      return total - Math.max(0, largest - (total - largest));
    case "single":
      return total;
  }
}

/** One disk, formatted: what a file system leaves of the disk, about 2.5 % less. */
export function formattedGiB(sizeGiB: number): number {
  return Math.round(sizeGiB * 0.975 * 10) / 10;
}

/** The new storage's size, or null before enough is chosen. */
export function newSizeGiB(
  form: StorageForm,
  offered: readonly StorageDevice[],
): number | null {
  const chosen = chosenDevices(form, offered);
  if (form.mode === "one") {
    return chosen[0] ? formattedGiB(chosen[0].sizeGiB) : null;
  }
  if (chosen.length < minDisks(form.way)) {
    return null;
  }
  return usableGiB(
    chosen.map((d) => d.sizeGiB),
    form.way,
  );
}

/**
 * Why a way cannot be chosen yet, or null when it can: the count still to tick, or, when the NAS
 * does not offer that many disks, how many it needs and has. Never "Choose 2 more" when there are
 * none left to choose.
 */
export function wayUnavailable(
  way: Way,
  chosen: number,
  offered: number,
): string | null {
  const need = minDisks(way);
  if (chosen >= need) {
    return null;
  }
  if (offered < need) {
    return `Needs ${String(need)} disks. Only ${String(offered)} can be used here.`;
  }
  const more = need - chosen;
  return `Choose ${String(more)} more ${more === 1 ? "disk" : "disks"}.`;
}

export interface StorageProblem {
  field: "disk";
  text: string;
}

export function storageProblems(
  form: StorageForm,
  offered: readonly StorageDevice[],
): StorageProblem[] {
  const chosen = chosenDevices(form, offered);
  if (form.mode === "one") {
    return chosen.length === 1
      ? []
      : [{ field: "disk", text: "Choose a disk." }];
  }
  const need = minDisks(form.way);
  if (chosen.length >= need) {
    return [];
  }
  return [
    {
      field: "disk",
      text:
        need === 2
          ? "Choose at least 2 disks."
          : `Choose at least ${String(need)} disks for this way of combining them.`,
    },
  ];
}

/** The primary names the loss and the outcome (1.4). */
export function primaryLabel(
  form: StorageForm,
  offered: readonly StorageDevice[],
): string {
  const chosen = chosenDevices(form, offered);
  if (form.mode === "several") {
    return chosen.length >= 2
      ? `Erase ${String(chosen.length)} disks and combine`
      : "Combine disks";
  }
  const device = chosen[0];
  return device ? `Erase ${device.id} and add storage` : "Add storage";
}

/** The confirmation's button: shorter, as the dialog has already named everything (1.5). */
export function confirmLabel(chosen: readonly StorageDevice[]): string {
  return chosen.length > 1
    ? `Erase ${String(chosen.length)} disks and combine`
    : `Erase ${chosen[0]?.id ?? ""} and add`;
}

/** What to type: every device name in the order listed, one space between (phase-5 7.2). */
export function confirmText(chosen: readonly StorageDevice[]): string {
  return chosen.map((d) => `/dev/${d.id}`).join(" ");
}

/** What is on a device now, as a clause after "Erases sdd": the loss in words. */
function lossWords(device: StorageDevice): string {
  if (device.holds) {
    return `: the file system ${device.holds.name} (${device.holds.type}, ${size(device.holds.sizeGiB)}) and everything in it.`;
  }
  if (device.raid) {
    return `, the empty RAID array (${device.raid.level.toLowerCase()} of ${listWords(device.raid.members)}). Anything left on it is overwritten; its disks stay in the array.`;
  }
  return `, an empty ${size(device.sizeGiB)} ${kindWords(device.kind)}. Anything left on it is overwritten.`;
}

/**
 * The consequence summary (1.4), one fact per sentence: the loss first and in the warning shape,
 * what is made, what one failing disk does, the warning level, the mount, and when it takes effect.
 * `parts` alternate plain and bold, starting plain.
 */
export function storageSentences(
  form: StorageForm,
  offered: readonly StorageDevice[],
): Sentence[] {
  const chosen = chosenDevices(form, offered);
  const made = newSizeGiB(form, offered);
  const out: Sentence[] = [];
  const several = form.mode === "several";

  if (several && chosen.length > 0) {
    const reused = chosen.filter((d) => d.holds);
    out.push({
      id: "loss",
      icon: "warning",
      tone: "warning",
      parts: [
        "",
        chosen.length === 1
          ? `Erases ${chosen[0]?.id ?? ""}`
          : `Erases ${String(chosen.length)} disks`,
        `: ${listWords(chosen.map((d) => d.id))} (${String(chosen.length)}${NBSP}×${NBSP}${size(chosen[0]?.sizeGiB ?? 0)})${
          reused.length > 0
            ? `, with ${reused.map((d) => `the file system ${d.holds?.name ?? ""} on ${d.id}`).join(" and ")}`
            : ""
        }.`,
      ],
    });
  } else if (!several && chosen[0]) {
    out.push({
      id: "loss",
      icon: "warning",
      tone: "warning",
      parts: ["", `Erases ${chosen[0].id}`, lossWords(chosen[0])],
    });
  }

  if (made === null) {
    out.push({
      id: "made",
      icon: "made",
      parts: [
        several
          ? "Makes new storage for shared folders from the disks you choose."
          : "Makes new storage for shared folders on the disk you choose.",
      ],
    });
  } else if (several) {
    out.push({
      id: "made",
      icon: "made",
      parts: [
        "Makes ",
        "new storage",
        ` ${WAY[form.way].as} with about `,
        size(made),
        " for shared folders.",
      ],
    });
  } else {
    out.push({
      id: "made",
      icon: "made",
      parts: [
        "Makes ",
        "new storage",
        " with about ",
        size(made),
        ` for shared folders, formatted as ${formatName(form.format)}.`,
      ],
    });
  }

  if (several && made !== null) {
    const way = WAY[form.way];
    out.push(
      way.loses
        ? {
            id: "fails",
            icon: "warning",
            tone: "warning",
            parts:
              form.way === "raid0"
                ? [
                    "If any disk fails, ",
                    "everything on all of them",
                    " is lost.",
                  ]
                : [
                    "If any disk fails, ",
                    "the files on it are lost",
                    ", and the rest may not open.",
                  ],
          }
        : {
            id: "fails",
            icon: "survive",
            parts: ["Keeps working if ", "1 disk", " fails."],
          },
    );
  }

  out.push(
    form.level === 0
      ? {
          id: "level",
          icon: "level",
          parts: ["Never warns you when it fills up."],
        }
      : {
          id: "level",
          icon: "level",
          parts: ["Warns you when it is ", `${String(form.level)}%`, " full."],
        },
  );
  const tags = form.tags.trim();
  if (tags) {
    out.push({
      id: "tags",
      icon: "tag",
      parts: ["Tagged ", tags, ", so you can tell it apart."],
    });
  }
  out.push({
    id: "mount",
    icon: "mount",
    parts: ["Mounts it, so shared folders can use it at once."],
  });
  out.push({
    id: "effect",
    icon: "effect",
    parts: ["Takes effect when you press ", primaryLabel(form, offered), "."],
  });
  return out;
}

/** The run's steps (phase-5 6.6 and 7.3), in the order they run. */
export function storageSteps(
  form: StorageForm,
  offered: readonly StorageDevice[],
): { id: string; label: string }[] {
  const chosen = chosenDevices(form, offered);
  const several = form.mode === "several";
  const steps: { id: string; label: string }[] = [
    {
      id: "check",
      label: several
        ? "Check the disks again"
        : `Check ${chosen[0]?.id ?? "the disk"} again`,
    },
  ];
  for (const device of chosen) {
    if (device.holds) {
      steps.push({ id: `erase-${device.id}`, label: `Erase ${device.id}` });
    }
  }
  steps.push(
    {
      id: "create",
      label: `Create the ${several ? "BTRFS" : (FORMAT[form.format].term ?? FORMAT[form.format].title)} file system`,
    },
    { id: "find", label: "Find the new file system" },
    { id: "setUp", label: "Set up the mount" },
    { id: "mount", label: "Mount the new file system" },
    { id: "verify", label: "Check that it is mounted" },
  );
  return steps;
}

/**
 * The blocks a way puts on each disk, row by row, for its glyph: a letter is a block of files, the
 * same letter twice is a copy, null is space left empty. BTRFS's mirror keeps two copies of each
 * block on two different disks, whatever the count.
 */
export function wayBlocks(way: Way, disks: number): (string | null)[][] {
  const letters = "ABCDEFGHIJKL";
  const rows: (string | null)[][] = [];
  for (let r = 0; r < 3; r += 1) {
    const row: (string | null)[] = Array.from({ length: disks }, () => null);
    switch (way) {
      case "raid1": {
        const letter = letters[r] ?? "?";
        row[r % disks] = letter;
        row[(r + 1) % disks] = letter;
        break;
      }
      case "raid10": {
        for (let d = 0; d < disks; d += 1) {
          row[d] = letters[r * 2 + Math.floor(d / 2)] ?? "?";
        }
        break;
      }
      case "raid0": {
        for (let d = 0; d < disks; d += 1) {
          row[d] = letters[r * disks + d] ?? "?";
        }
        break;
      }
      case "single": {
        // One disk fills before the next: the first holds three blocks, the second one.
        row[0] = letters[r] ?? "?";
        if (r === 0 && disks > 1) {
          row[1] = "D";
        }
        break;
      }
    }
    rows.push(row);
  }
  return rows;
}
