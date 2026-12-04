// SPDX-License-Identifier: GPL-3.0-or-later
// The two RAID forms as data (docs/design/redesign-raid.md 4, 5; the rules of phase-5-raid.md 0.4,
// 0.7, 3.2, 4.3 where the redesign keeps them). Create: which disks, the level (which follows the
// disks until the person chooses one, never Stripe, P3), and what the array holds. Add a disk: what
// it is for (no default when asked, D15) and which disk, one unless the array is made bigger (D14).
// What the form can start is built here, so the run is given exactly what the summary said. Pure.
import type { DiskDevice, MdArray } from "@omv-webui/react-api-omv/generated";
import {
  DEFAULT_LEVEL,
  tagsTooLong,
  tagsToSave,
} from "../filesystems/fsModel.ts";
import type { PictureMember } from "./arrayPicture.ts";
import {
  bytesOf,
  diskOf,
  type RaidChoices,
  type RaidDiskChoice,
} from "./raidChoices.ts";
import {
  canLose,
  levelKey,
  MIN_DISKS,
  usableSize,
  type AddMode,
  type CreateLevel,
  type KnownLevel,
  type Report,
} from "./raidModel.ts";
import type {
  AddChoices,
  AddPurpose,
  CreateChoices,
  CreateDraft,
  DiskTarget,
  FsFormat,
  RaidRun,
} from "./raidRun.ts";

// ---- Shared ---------------------------------------------------------------------------------------

export const targetOf = (choice: RaidDiskChoice): DiskTarget => ({
  kind: "disk",
  group: choice.group,
  disk: choice.disk,
  holds: choice.holds,
});

/** The disks a run was started with, as the form offers them while it runs. */
export const choicesOfTargets = (
  targets: readonly DiskTarget[],
): RaidChoices => ({
  state: "known",
  empty: targets
    .filter((t) => t.group === "empty")
    .map(({ group, disk, holds }) => ({ group, disk, holds })),
  reuse: targets
    .filter((t) => t.group === "reuse")
    .map(({ group, disk, holds }) => ({ group, disk, holds })),
  unusable: [],
});

/** The offered disks in the order the cards list them: empty first, then those that hold something. */
export const offeredOf = (
  choices: Extract<RaidChoices, { state: "known" }>,
): RaidDiskChoice[] => [...choices.empty, ...choices.reuse];

/** A choice's key: the disk's device file as DiskMgmt.getList gives it. */
export const keyOf = (choice: RaidDiskChoice): string => choice.disk.devicefile;

/** The chosen disks that are still offered, in the order offered. */
export const chosenOf = (
  keys: readonly string[],
  offered: readonly RaidDiskChoice[],
): RaidDiskChoice[] => offered.filter((c) => keys.includes(keyOf(c)));

export interface FormProblem {
  /** The question it belongs to, and the error summary's target. */
  field: "disks" | "level" | "purpose" | "tags";
  kind:
    | "min"
    | "minFor"
    | "chooseLevel"
    | "choosePurpose"
    | "chooseDisk"
    | "chooseDisks"
    | "tagsTooLong";
  /** For "minFor": the disks the level needs. */
  need?: number;
  level?: CreateLevel;
}

// ---- Create (redesign-raid 4) ---------------------------------------------------------------------

/** The level mdadm reports for each level the form offers, for its blocks and glyph. */
export const KNOWN_LEVEL: Readonly<Record<CreateLevel, KnownLevel>> = {
  mirror: "raid1",
  raid5: "raid5",
  raid6: "raid6",
  raid10: "raid10",
  stripe: "raid0",
};

/** What the array holds: a file system in one of these formats, or nothing yet. */
export type Hold = FsFormat | "empty";

export interface CreateForm {
  /** The chosen disks' keys. */
  disks: string[];
  /** The person's own level; null while the level follows the disks (rethink 3.4). */
  level: CreateLevel | null;
  hold: Hold;
  tags: string;
  warn: number;
}

/**
 * The level the disks call for (rethink 3.4): Mirror for 2, Parity for 3, Double parity for 4 or
 * more. Never Stripe (P3): it is chosen only by the person's own press.
 */
export function recommendedLevel(count: number): CreateLevel | null {
  if (count >= 4) {
    return "raid6";
  }
  if (count === 3) {
    return "raid5";
  }
  return count === 2 ? "mirror" : null;
}

export const levelOf = (form: CreateForm, count: number): CreateLevel | null =>
  form.level ?? recommendedLevel(count);

/** Enough disks are chosen for the level the form shows. */
export const enoughFor = (level: CreateLevel | null, count: number): boolean =>
  level !== null && count >= MIN_DISKS[level];

export const blankCreateForm = (): CreateForm => ({
  disks: [],
  level: null,
  hold: "ext4",
  tags: "",
  warn: DEFAULT_LEVEL,
});

/**
 * The form a saved draft opens with. Stripe is never preselected (P3, D24): a draft that had it comes
 * back with the level following the disks again.
 */
export function createFormOfDraft(draft: CreateDraft | null): CreateForm {
  if (draft === null) {
    return blankCreateForm();
  }
  return {
    disks: [...draft.chosen],
    level: draft.level === "stripe" ? null : draft.level,
    hold: draft.forFiles ? draft.format : "empty",
    tags: draft.tags,
    warn: draft.warn,
  };
}

export const draftOfCreateForm = (form: CreateForm): CreateDraft => ({
  chosen: form.disks,
  level: form.level,
  forFiles: form.hold !== "empty",
  format: form.hold === "empty" ? "ext4" : form.hold,
  tags: form.tags,
  warn: form.warn,
});

/** The form as a run was started with it: the run's disks and level, the draft's tags. */
export const createFormOfRun = (
  choices: CreateChoices,
  draft: CreateDraft | null,
): CreateForm => ({
  disks: choices.targets.map((t) => t.disk.devicefile),
  level: choices.level,
  hold: choices.forFiles ? choices.format : "empty",
  tags: draft?.tags ?? choices.tags,
  warn: choices.warn,
});

/** What pressing the primary refuses (0.9): too few disks, no level, tags too long. */
export function createProblems(form: CreateForm, count: number): FormProblem[] {
  const problems: FormProblem[] = [];
  const level = levelOf(form, count);
  if (count < 2) {
    problems.push({ field: "disks", kind: "min" });
  } else if (level !== null && count < MIN_DISKS[level]) {
    problems.push({
      field: "disks",
      kind: "minFor",
      need: MIN_DISKS[level],
      level,
    });
  }
  if (level === null) {
    problems.push({ field: "level", kind: "chooseLevel" });
  }
  if (form.hold !== "empty" && tagsTooLong(form.tags)) {
    problems.push({ field: "tags", kind: "tagsTooLong" });
  }
  return problems;
}

/** What the run is given, once nothing is refused. */
export function createChoicesOf(
  form: CreateForm,
  chosen: readonly RaidDiskChoice[],
): CreateChoices | null {
  const level = levelOf(form, chosen.length);
  if (level === null || createProblems(form, chosen.length).length > 0) {
    return null;
  }
  const forFiles = form.hold !== "empty";
  return {
    kind: "create",
    targets: chosen.map(targetOf),
    level,
    forFiles,
    format: form.hold === "empty" ? "ext4" : form.hold,
    tags: forFiles ? tagsToSave(form.tags) : "",
    warn: form.warn,
  };
}

/** The disks' sizes, in bytes, and the space a level leaves of them (0.4). */
export const sizesOf = (chosen: readonly RaidDiskChoice[]): number[] =>
  chosen.map((c) => bytesOf(c.disk.size));

export const usableOf = (level: CreateLevel, sizes: readonly number[]) =>
  usableSize(levelKey(level), sizes);

/** How many disks a level keeps working through, for the chosen count (0.4). */
export function survives(level: CreateLevel, count: number): number {
  return canLose(levelKey(level), Math.max(count, MIN_DISKS[level]));
}

/** The tags and warning level changed from their defaults, for "More options". */
export const changedCreateOptions = (form: CreateForm): number =>
  (form.tags.trim() === "" ? 0 : 1) + (form.warn === DEFAULT_LEVEL ? 0 : 1);

// ---- Add a disk (redesign-raid 5) -----------------------------------------------------------------

/**
 * The disks the form treats as chosen: the person's, still offered; one only unless the array is made
 * bigger; and when exactly one disk is offered and none is chosen, that one (4.3 A2).
 */
export function pickedOf(
  keys: readonly string[],
  offered: readonly RaidDiskChoice[],
  bigger: boolean,
): RaidDiskChoice[] {
  let picked = chosenOf(keys, offered);
  const [only] = offered;
  if (!bigger && picked.length === 0 && offered.length === 1 && only) {
    picked = [only];
  }
  return bigger ? picked : picked.slice(0, 1);
}

/** The purpose a form opens with: fixed by the array, or the person's earlier one; never a default. */
export const initialPurpose = (
  mode: AddMode,
  saved: AddPurpose | null,
): AddPurpose | null =>
  mode === "replace" ? "replace" : mode === "spare" ? "spare" : saved;

export function addProblems(
  purpose: AddPurpose | null,
  count: number,
): FormProblem[] {
  const problems: FormProblem[] = [];
  if (purpose === null) {
    problems.push({ field: "purpose", kind: "choosePurpose" });
  }
  if (count === 0) {
    problems.push({
      field: "disks",
      kind: purpose === "bigger" ? "chooseDisks" : "chooseDisk",
    });
  }
  return problems;
}

/** What the run is given: the array and its roles as the summary showed them (4.4, 4.5). */
export function addChoicesOf(
  row: MdArray,
  report: Report | null,
  purpose: AddPurpose | null,
  picked: readonly RaidDiskChoice[],
  minSize: number | null,
  disks: readonly DiskDevice[] | undefined,
): AddChoices | null {
  if (purpose === null || picked.length === 0) {
    return null;
  }
  const known = report !== null && report.known ? report : null;
  const failedMember = known?.members.find((m) => m.role === "failed") ?? null;
  const failedDisk =
    failedMember === null ? undefined : diskOf(failedMember.device, disks);
  const memberSizes = Array.from(
    { length: row.numdevices },
    () => minSize ?? 0,
  );
  const newSizes = picked.map((c) => bytesOf(c.disk.size));
  return {
    kind: "add",
    array: row,
    roles: {
      working: known?.working ?? 0,
      spares: known?.spares ?? 0,
      failed: known?.failed ?? 0,
      missing: known?.missing ?? 0,
    },
    minSize,
    estimate:
      purpose === "bigger" && minSize !== null
        ? usableSize(levelKey(row.level), [...memberSizes, ...newSizes])
        : null,
    purpose,
    targets: picked.map(targetOf),
    takeOut:
      purpose === "replace" && failedMember !== null
        ? {
            ...failedMember,
            model: failedDisk?.model.trim() ?? "",
            serial: failedDisk?.serialnumber.trim() ?? "",
          }
        : null,
  };
}

/** The run adding a disk to this array, if this session has one. */
export const runFor = (
  run: RaidRun | null,
  row: Pick<MdArray, "uuid">,
): RaidRun | null =>
  run !== null &&
  run.choices.kind === "add" &&
  run.choices.array.uuid.toLowerCase() === row.uuid.toLowerCase()
    ? run
    : null;

/** The question a run was started from: the choice was asked of a RAID5 or RAID6 unless it replaced. */
export const modeOfRun = (purpose: AddPurpose, level: string): AddMode => {
  const key = levelKey(level);
  return purpose === "replace"
    ? "replace"
    : key === "raid5" || key === "raid6"
      ? "either"
      : "spare";
};

/** "sdb" from "/dev/sdb". */
export const shortName = (device: string): string =>
  device.replace(/^\/dev\//, "");

/**
 * The array as it will be (5): to replace, the new disk takes the first missing or failed slot; as a
 * spare it stands apart; to grow, each joins the array. Each new disk is drawn as being added.
 * A disk the array already lists (a run under way) is not drawn twice.
 */
export function membersAfter(
  members: readonly PictureMember[],
  purpose: AddPurpose | null,
  added: readonly { id: string; shape: PictureMember["shape"] }[],
  adding = true,
): PictureMember[] {
  const listed = new Set(members.map((m) => m.id));
  const fresh = added.filter((d) => !listed.has(d.id));
  const marked = members.map((m) =>
    added.some((d) => d.id === m.id) ? { ...m, adding } : m,
  );
  const [first] = fresh;
  if (purpose === "replace" && first) {
    const slot =
      marked.findIndex((m) => m.role === "missing") >= 0
        ? marked.findIndex((m) => m.role === "missing")
        : marked.findIndex((m) => m.role === "failed");
    const joining: PictureMember = { ...first, role: "joining", adding };
    return slot < 0
      ? [...marked, joining]
      : marked.map((m, i) => (i === slot ? joining : m));
  }
  if (purpose === "spare" && first) {
    return [...marked, { ...first, role: "spare", adding }];
  }
  if (purpose === "bigger") {
    return [
      ...marked,
      ...fresh.map((d): PictureMember => ({ ...d, role: "joining", adding })),
    ];
  }
  return marked;
}

/**
 * How many disks the array can lose once the new one is in (0.4): for a replacement, its level less
 * the slots still short. `again` when that is all it could lose before a disk went.
 */
export function protectionAfter(
  row: Pick<MdArray, "level" | "numdevices">,
  short: number,
): { left: number; again: boolean } {
  const full = canLose(levelKey(row.level), row.numdevices);
  const stillShort = Math.max(0, short - 1);
  return { left: Math.max(0, full - stillShort), again: stillShort === 0 };
}
