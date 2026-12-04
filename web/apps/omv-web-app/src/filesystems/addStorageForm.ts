// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's form, as one form for one disk and several (docs/design/redesign-add-storage.md 1.2
// to 1.4): its answers, what switching between one disk and several keeps, which devices are chosen
// from what is offered (phase 5 file-systems design 6.3 and 6.4, the stricter list having already won
// in storageChoices), the problems a press of the primary finds, the estimated size of the new
// storage, why a way of combining cannot be chosen yet, and the choices a confirmed run is started
// with. Pure: no words, no React, nothing that reaches the backend.
import { parseByteCount } from "../format/format.ts";
import type {
  FlowChoices,
  FlowDraft,
  FlowKind,
  Format,
  Target,
} from "./flowRun.ts";
import { DEFAULT_LEVEL, tagsToSave, tagsTooLong } from "./fsModel.ts";
import {
  allChoices,
  btrfsUsable,
  choiceKey,
  diskBytes,
  minDisks,
  type ArrayChoice,
  type BtrfsProfile,
  type DiskChoice,
  type StorageChoice,
  type StorageChoices,
} from "./storageChoices.ts";

export type KnownChoices = Extract<StorageChoices, { state: "known" }>;

/** The four formats of one disk (6.4 A2), EXT4 first and the default. */
export const FORMATS: readonly Format[] = ["ext4", "xfs", "btrfs", "f2fs"];

export interface StorageForm {
  /** "single": one disk (or an array); "multi": several disks, combined. */
  mode: FlowKind;
  /** The device chosen for one disk, by its key (storageChoices' `choiceKey`). */
  one: string | null;
  /** The disks ticked for several, by key. */
  several: readonly string[];
  format: Format;
  profile: BtrfsProfile;
  tags: string;
  level: number;
}

/**
 * The form as it opens: the mode the address asked for, what was chosen before in this session (the
 * drafts kept for "Choose again"), and a disk handed over from its page, which is chosen for one disk.
 */
export function initialForm(
  mode: FlowKind,
  drafts: Partial<Record<FlowKind, FlowDraft>>,
  handoff: string | null,
): StorageForm {
  const single = drafts.single;
  const multi = drafts.multi;
  const shared = drafts[mode] ?? single ?? multi;
  return {
    mode,
    one: handoff ?? single?.chosen[0] ?? null,
    several: multi?.chosen ?? [],
    format: single?.format ?? "ext4",
    profile: multi?.profile ?? "raid1",
    tags: shared?.tags ?? "",
    level: shared?.level ?? DEFAULT_LEVEL,
  };
}

/** The drafts to keep for both modes, so "Choose again" returns to the form as it was. */
export function draftsOf(form: StorageForm): Record<FlowKind, FlowDraft> {
  const common = {
    format: form.format,
    profile: form.profile,
    tags: form.tags,
    level: form.level,
  };
  return {
    single: { ...common, chosen: form.one === null ? [] : [form.one] },
    multi: { ...common, chosen: [...form.several] },
  };
}

/** What can be combined: disks only, never an array (7.1), in the groups' order. */
export const combinable = (choices: KnownChoices): DiskChoice[] => [
  ...choices.empty,
  ...choices.reuse,
];

/** What a mode offers, in the groups' order (6.4 A1, 7.1 B1). */
export const offeredFor = (
  choices: KnownChoices,
  mode: FlowKind,
): StorageChoice[] =>
  mode === "multi" ? combinable(choices) : allChoices(choices);

/**
 * Switching between one disk and several keeps what it can (1.2): the disk chosen for one becomes
 * the first ticked for several when none is ticked yet (an array cannot be combined), and the first
 * ticked disk becomes the one when none is chosen. Format, way, tags and level stay as they are.
 */
export function switchMode(
  form: StorageForm,
  mode: FlowKind,
  choices: KnownChoices | null,
): StorageForm {
  if (mode === form.mode) {
    return form;
  }
  if (mode === "multi") {
    const disks = new Set(
      choices === null ? [] : combinable(choices).map(choiceKey),
    );
    const several =
      form.several.length > 0
        ? form.several
        : form.one !== null && disks.has(form.one)
          ? [form.one]
          : [];
    return { ...form, mode, several };
  }
  return { ...form, mode, one: form.one ?? form.several[0] ?? null };
}

/**
 * The chosen devices, in the order they are listed, which is the order the confirmation types them
 * (7.2). A chosen device that is no longer offered is simply not chosen. For one disk, a single
 * offered device is chosen (6.4).
 */
export function chosenOf(
  form: StorageForm,
  choices: KnownChoices,
): StorageChoice[] {
  const offered = offeredFor(choices, form.mode);
  if (form.mode === "multi") {
    return offered.filter((c) => form.several.includes(choiceKey(c)));
  }
  const one = offered.find((c) => choiceKey(c) === form.one);
  if (one !== undefined) {
    return [one];
  }
  const [only] = offered;
  return offered.length === 1 && only !== undefined ? [only] : [];
}

/** "More options: tags, warning level, 1 changed": how many of them are not at their default. */
export const changedOptions = (form: StorageForm): number =>
  Number(form.tags.trim() !== "") + Number(form.level !== DEFAULT_LEVEL);

export type StorageProblem =
  | { field: "disk"; kind: "choose" }
  | { field: "disk"; kind: "min"; need: number }
  | { field: "tags"; kind: "tagsTooLong" };

/** What a press of the primary finds (rethink 3.8): the device choice first, then the tags. */
export function storageProblems(
  form: StorageForm,
  chosen: readonly StorageChoice[],
): StorageProblem[] {
  const problems: StorageProblem[] = [];
  if (form.mode === "single" && chosen.length !== 1) {
    problems.push({ field: "disk", kind: "choose" });
  }
  if (form.mode === "multi" && chosen.length < minDisks(form.profile)) {
    problems.push({ field: "disk", kind: "min", need: minDisks(form.profile) });
  }
  if (tagsTooLong(form.tags)) {
    problems.push({ field: "tags", kind: "tagsTooLong" });
  }
  return problems;
}

/** A device's size in bytes: a disk's, or an array's; 0 when it has none. */
export const choiceBytes = (choice: StorageChoice): number =>
  choice.kind === "disk"
    ? diskBytes(choice.disk)
    : (parseByteCount(choice.array.size) ?? 0);

/**
 * The new storage's size in bytes, or null before enough is chosen. One device: its own size, as the
 * NAS reports it; the file system's records take a little of it, which this page does not guess.
 * Several disks: the usable space of the chosen way (phase-5 file-systems D18), said with "about".
 */
export function newSizeBytes(
  form: StorageForm,
  chosen: readonly StorageChoice[],
): number | null {
  if (form.mode === "single") {
    const [one] = chosen;
    return one === undefined ? null : choiceBytes(one);
  }
  if (chosen.length < minDisks(form.profile)) {
    return null;
  }
  return btrfsUsable(chosen.map(choiceBytes), form.profile);
}

export type WayUnavailable =
  { kind: "more"; count: number } | { kind: "needs"; need: number };

/**
 * Why a way of combining cannot be chosen yet, or null when it can: the disks still to tick, or, when
 * the NAS does not offer that many, how many it needs. Never "Choose 2 more" when none are left to
 * choose.
 */
export function wayUnavailable(
  profile: BtrfsProfile,
  chosen: number,
  offered: number,
): WayUnavailable | null {
  const need = minDisks(profile);
  if (chosen >= need) {
    return null;
  }
  if (offered < need) {
    return { kind: "needs", need };
  }
  return { kind: "more", count: need - chosen };
}

export const targetOf = (choice: StorageChoice): Target =>
  choice.kind === "disk"
    ? {
        kind: "disk",
        group: choice.group,
        disk: choice.disk,
        holds: choice.holds,
      }
    : { kind: "raid", array: choice.array };

/** The choices a confirmed run starts with: several disks always make BTRFS (7.1). */
export function toFlowChoices(
  form: StorageForm,
  chosen: readonly StorageChoice[],
): FlowChoices {
  const multi = form.mode === "multi";
  return {
    kind: form.mode,
    targets: chosen.map(targetOf),
    format: multi ? "btrfs" : form.format,
    profile: multi ? form.profile : null,
    tags: tagsToSave(form.tags),
    level: form.level,
  };
}

/** A run's targets as the choices the form drew them from, for the questions while it runs. */
export const choiceOfTarget = (target: Target): StorageChoice =>
  target.kind === "disk"
    ? {
        kind: "disk",
        group: target.group,
        disk: target.disk,
        holds: target.holds,
      }
    : { kind: "raid", group: "raid", array: target.array };

/** The offered choices a run's questions show: what was chosen, in its groups, nothing else. */
export function choicesOfRun(choices: FlowChoices): KnownChoices {
  const all = choices.targets.map(choiceOfTarget);
  return {
    state: "known",
    empty: all.filter(
      (c): c is DiskChoice => c.kind === "disk" && c.group === "empty",
    ),
    raid: all.filter((c): c is ArrayChoice => c.kind === "raid"),
    reuse: all.filter(
      (c): c is DiskChoice => c.kind === "disk" && c.group === "reuse",
    ),
    unusable: [],
  };
}

/** A run's answers as the form shows them, read-only, while it runs and after. */
export function formOfRun(
  choices: FlowChoices,
  draft: FlowDraft | undefined,
): StorageForm {
  const keys = choices.targets.map((t) => choiceKey(choiceOfTarget(t)));
  return {
    mode: choices.kind,
    one: choices.kind === "single" ? (keys[0] ?? null) : null,
    several: choices.kind === "multi" ? keys : [],
    format: choices.format,
    profile: choices.profile ?? "raid1",
    tags: draft?.tags ?? choices.tags,
    level: choices.level,
  };
}

/** "/dev/sdb" → "sdb": how the summary, the buttons and the picture name a device. */
export const shortDevice = (device: string): string =>
  device.replace(/^\/dev\//u, "");
