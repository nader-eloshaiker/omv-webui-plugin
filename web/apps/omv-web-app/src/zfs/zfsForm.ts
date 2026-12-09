// SPDX-License-Identifier: GPL-3.0-or-later
// The three ZFS forms as data (docs/design/redesign-zfs.md 4, 6, 7; the rules of phase-5-zfs.md 0.7,
// 0.8, 3.2, 4.2 and 7.2 where the redesign keeps them). Create a pool: which disks, the layout (which
// follows the disks until the person chooses one, never Stripe, P3), the pool's name (the first free
// of pool1, pool2..., 9.1, until the person types one) and what it holds. Add a file system: its name
// and how large it may grow. Replace a disk: which disk goes and which takes its place, and the pool
// as it will be. What a form can start is built here, so the run is given exactly what the summary
// said. Pure.
import type { DiskDevice, ZfsObject } from "@atrium-ui/react-api-omv/generated";
import type { PoolMember } from "../components/molecules/PoolPicture.tsx";
import { naturalCompare } from "../format/format.ts";
import { bytesOf } from "../raid/raidChoices.ts";
import { deviceOf, type ZfsChoices, type ZfsDiskChoice } from "./zfsChoices.ts";
import {
  fsNameProblem,
  groupCanLose,
  MIN_DISKS,
  poolNameProblem,
  quotaBytes,
  quotaValue,
  usableSize,
  type CreateLayout,
  type FsNameProblem,
  type PoolDisk,
  type PoolNameProblem,
  type PoolReport,
} from "./zfsModel.ts";
import type { PoolPictureData } from "./zfsPages.ts";
import type { AddFsChoices, CreateChoices, CreateDraft } from "./zfsRun.ts";

// ---- Shared ---------------------------------------------------------------------------------------

type Known = Extract<ZfsChoices, { state: "known" }>;

/** A choice's key: the disk's device file as DiskMgmt.getList gives it. */
export const keyOf = (choice: ZfsDiskChoice): string => choice.disk.devicefile;

/** The offered disks in the order the cards list them: empty first, then those that hold something. */
export const offeredOf = (choices: Known): ZfsDiskChoice[] => [
  ...choices.empty,
  ...choices.reuse,
];

/** The chosen disks that are still offered, in the order offered. */
export const chosenOf = (
  keys: readonly string[],
  offered: readonly ZfsDiskChoice[],
): ZfsDiskChoice[] => offered.filter((c) => keys.includes(keyOf(c)));

/** In device order, as the disks list them: the summary, the dialog and the typed names follow it. */
export const inDeviceOrder = (
  chosen: readonly ZfsDiskChoice[],
): ZfsDiskChoice[] =>
  [...chosen].sort((a, b) =>
    naturalCompare(a.disk.devicename, b.disk.devicename),
  );

/** The disks a run was started with, as the form offers them while it runs. */
export const choicesOfTargets = (
  targets: readonly ZfsDiskChoice[],
): ZfsChoices => ({
  state: "known",
  empty: targets.filter((t) => t.group === "empty"),
  reuse: targets.filter((t) => t.group === "reuse"),
  unusable: [],
});

/** "sdb" from "/dev/sdb". */
export const shortName = (device: string): string =>
  device.replace(/^\/dev\//, "");

/** The disks' sizes, in bytes. */
export const sizesOf = (chosen: readonly ZfsDiskChoice[]): number[] =>
  chosen.map((c) => bytesOf(c.disk.size));

/** What pressing a form's primary refuses, with the question it belongs to (the error summary's target). */
export type FormProblem =
  | { field: "disks"; kind: "min" }
  | { field: "disks"; kind: "minFor"; need: number; layout: CreateLayout }
  | { field: "layout"; kind: "chooseLayout" }
  | { field: "name"; kind: "pool"; problem: PoolNameProblem; name: string }
  | {
      field: "name" | "fsName";
      kind: "fs";
      problem: FsNameProblem;
      name: string;
      pool: string;
    }
  | { field: "name"; kind: "fsEmpty" }
  | { field: "limit"; kind: "limit" }
  | { field: "old"; kind: "chooseOld" }
  | { field: "disks"; kind: "chooseDisk" };

// ---- Create a pool (redesign-zfs 4) ---------------------------------------------------------------

/** What the pool holds: a first file system for shared folders, or nothing yet (P6). */
export type Hold = "fs" | "empty";

export interface CreateForm {
  /** The chosen disks' keys. */
  disks: string[];
  /** The person's own layout; null while the layout follows the disks (rethink 3.4). */
  layout: CreateLayout | null;
  /** The person's own name; null while it is the first free one (9.1). */
  name: string | null;
  hold: Hold;
  fsName: string;
}

/** The first file system's name until the person types another (old 3.2). */
export const FIRST_FS = "data";

/**
 * The layout the disks call for (rethink 3.4): Mirror for 2, Parity (RAID-Z1) for 3, Double parity
 * (RAID-Z2) for 4 or more. Never Triple parity, and never Stripe (P3): those are chosen only by the
 * person's own press, even for one disk.
 */
export function recommendedLayout(count: number): CreateLayout | null {
  if (count >= 4) {
    return "raidz2";
  }
  if (count === 3) {
    return "raidz1";
  }
  return count === 2 ? "mirror" : null;
}

export const layoutOf = (
  form: Pick<CreateForm, "layout">,
  count: number,
): CreateLayout | null => form.layout ?? recommendedLayout(count);

/** Enough disks are chosen for the layout the form shows. */
export const enoughFor = (
  layout: CreateLayout | null,
  count: number,
): layout is CreateLayout => layout !== null && count >= MIN_DISKS[layout];

/** The first of pool1, pool2... that no pool has, compared without case (redesign-zfs 4, 9.1). */
export function firstFreePoolName(taken: readonly string[]): string {
  const names = new Set(taken.map((p) => p.toLowerCase()));
  let n = 1;
  while (names.has(`pool${String(n)}`)) {
    n += 1;
  }
  return `pool${String(n)}`;
}

/** The pool's name as the form shows it: the person's, or the first free one. */
export const poolNameOf = (
  form: Pick<CreateForm, "name">,
  taken: readonly string[],
): string => form.name ?? firstFreePoolName(taken);

export const blankCreateForm = (): CreateForm => ({
  disks: [],
  layout: null,
  name: null,
  hold: "fs",
  fsName: FIRST_FS,
});

/**
 * The form a saved draft opens with. Stripe is never preselected (P3, P4): a draft that had it comes
 * back with the layout following the disks again.
 */
export function createFormOfDraft(draft: CreateDraft | null): CreateForm {
  if (draft === null) {
    return blankCreateForm();
  }
  return {
    disks: [...draft.chosen],
    layout: draft.layout === "basic" ? null : draft.layout,
    name: draft.name,
    hold: draft.withFs ? "fs" : "empty",
    fsName: draft.fsName,
  };
}

export const draftOfCreateForm = (form: CreateForm): CreateDraft => ({
  chosen: form.disks,
  layout: form.layout,
  name: form.name,
  withFs: form.hold === "fs",
  fsName: form.fsName,
});

/** The form as a run was started with it. */
export const createFormOfRun = (
  choices: CreateChoices,
  draft: CreateDraft | null,
): CreateForm => ({
  disks: choices.targets.map(keyOf),
  layout: choices.layout,
  name: choices.name,
  hold: choices.fs === null ? "empty" : "fs",
  fsName: choices.fs ?? draft?.fsName ?? FIRST_FS,
});

/**
 * What pressing the primary refuses (0.7, 0.10): no disk, too few for the layout, no layout, a pool
 * name ZFS or the NAS refuses or one taken, and a first file system's name ZFS refuses.
 */
export function createProblems(
  form: CreateForm,
  count: number,
  taken: readonly string[],
): FormProblem[] {
  const problems: FormProblem[] = [];
  const layout = layoutOf(form, count);
  if (count === 0) {
    problems.push({ field: "disks", kind: "min" });
  } else if (layout !== null && count < MIN_DISKS[layout]) {
    problems.push({
      field: "disks",
      kind: "minFor",
      need: MIN_DISKS[layout],
      layout,
    });
  }
  if (layout === null) {
    problems.push({ field: "layout", kind: "chooseLayout" });
  }
  const name = poolNameOf(form, taken);
  const nameProblem = poolNameProblem(name, taken);
  if (nameProblem !== null) {
    problems.push({ field: "name", kind: "pool", problem: nameProblem, name });
  }
  if (form.hold === "fs") {
    const fsProblem = fsNameProblem(form.fsName, [], name);
    if (fsProblem !== null) {
      problems.push({
        field: "fsName",
        kind: "fs",
        problem: fsProblem,
        name: form.fsName,
        pool: name,
      });
    }
  }
  return problems;
}

/** What the run is given, once nothing is refused: the disks in device order. */
export function createChoicesOf(
  form: CreateForm,
  chosen: readonly ZfsDiskChoice[],
  taken: readonly string[],
): CreateChoices | null {
  const layout = layoutOf(form, chosen.length);
  if (
    layout === null ||
    createProblems(form, chosen.length, taken).length > 0
  ) {
    return null;
  }
  return {
    kind: "create",
    targets: inDeviceOrder(chosen),
    layout,
    name: poolNameOf(form, taken),
    fs: form.hold === "fs" ? form.fsName : null,
    usable: usableSize(layout, sizesOf(chosen)),
  };
}

// ---- Add a file system (redesign-zfs 6) -----------------------------------------------------------

export type Limit = "none" | "upTo";

export interface AddFsForm {
  name: string;
  limit: Limit;
  amount: string;
  unit: "G" | "T";
}

export const blankAddFsForm = (): AddFsForm => ({
  name: "",
  limit: "none",
  amount: "",
  unit: "G",
});

/** The form as a run was started with it. */
export const addFsFormOfRun = (choices: AddFsChoices): AddFsForm => ({
  name: choices.name,
  limit: choices.limit === null ? "none" : "upTo",
  amount: choices.limit?.amount ?? "",
  unit: choices.limit?.unit ?? "G",
});

/** The limit as the run sends it; null for no limit. */
export const limitOf = (
  form: AddFsForm,
): { amount: string; unit: "G" | "T" } | null =>
  form.limit === "upTo" ? { amount: form.amount, unit: form.unit } : null;

/** The limit in bytes, for the rail's picture and the summary; null without one or when not valid. */
export function limitBytesOf(form: AddFsForm): number | null {
  const limit = limitOf(form);
  if (limit === null || quotaValue(limit) === null) {
    return null;
  }
  return quotaBytes(limit.amount.trim(), limit.unit);
}

/** What pressing "Add file system" refuses (0.7, 4.2): no name, a name refused or taken, a bad limit. */
export function addFsProblems(
  form: AddFsForm,
  rows: readonly ZfsObject[],
  pool: string,
): FormProblem[] {
  const problems: FormProblem[] = [];
  if (form.name === "") {
    problems.push({ field: "name", kind: "fsEmpty" });
  } else {
    const problem = fsNameProblem(form.name, rows, pool);
    if (problem !== null) {
      problems.push({
        field: "name",
        kind: "fs",
        problem,
        name: form.name,
        pool,
      });
    }
  }
  const limit = limitOf(form);
  if (limit !== null && quotaValue(limit) === null) {
    problems.push({ field: "limit", kind: "limit" });
  }
  return problems;
}

export function addFsChoicesOf(
  form: AddFsForm,
  rows: readonly ZfsObject[],
  pool: string,
): AddFsChoices | null {
  if (addFsProblems(form, rows, pool).length > 0) {
    return null;
  }
  const limit = limitOf(form);
  return {
    kind: "addFs",
    pool,
    name: form.name,
    limit:
      limit === null ? null : { amount: limit.amount.trim(), unit: limit.unit },
  };
}

// ---- Replace a disk (redesign-zfs 7) --------------------------------------------------------------

/** "sdb": a pool's disk by its device on this NAS, else ZFS's name for it. */
export const poolDiskName = (
  d: PoolDisk,
  disks: readonly DiskDevice[] | undefined,
): string => shortName(deviceOf(d, disks));

/** What pressing the primary refuses: no disk being replaced, no disk to take its place. */
export function replaceProblems(
  old: PoolDisk | undefined,
  target: ZfsDiskChoice | undefined,
): FormProblem[] {
  const problems: FormProblem[] = [];
  if (old === undefined) {
    problems.push({ field: "old", kind: "chooseOld" });
  }
  if (target === undefined) {
    problems.push({ field: "disks", kind: "chooseDisk" });
  }
  return problems;
}

/**
 * The disk the form treats as the new one: the person's, still offered; or, when exactly one disk is
 * offered, that one (old 7.2).
 */
export function pickedOf(
  key: string | null,
  offered: readonly ZfsDiskChoice[],
): ZfsDiskChoice | undefined {
  const chosen = offered.find((c) => keyOf(c) === key);
  if (chosen !== undefined) {
    return chosen;
  }
  return offered.length === 1 ? offered[0] : undefined;
}

/**
 * The pool as it will be (redesign-zfs 7): the new disk in the old one's place, drawn as joining until
 * the run is done and as rebuilding after. The old disk's place is found in ZFS's report: its data
 * group, and the places before it there (a spare standing in is drawn as two disks). The picture is
 * returned as it was when the old disk is not a data disk of the report.
 */
export function replacedPicture(
  picture: PoolPictureData,
  report: PoolReport,
  old: PoolDisk | undefined,
  added: PoolMember | null,
): PoolPictureData {
  if (!report.known || old === undefined || added === null) {
    return picture;
  }
  const data = report.groups.filter((g) => g.class === "data");
  const groupIndex = data.indexOf(old.group);
  const group = data[groupIndex];
  if (group === undefined) {
    return picture;
  }
  const entry = group.entries.findIndex(
    (e) => e.kind === "disk" && e.disk === old.disk,
  );
  if (entry < 0) {
    return picture;
  }
  const place = group.entries
    .slice(0, entry)
    .reduce((n, e) => n + (e.kind === "spare" ? 2 : 1), 0);
  return {
    ...picture,
    groups: picture.groups.map((g, i) =>
      i === groupIndex
        ? {
            ...g,
            members: g.members.map((m, j) => (j === place ? added : m)),
          }
        : g,
    ),
  };
}

/**
 * How many disks the old disk's group can lose once the new disk is in, all its places filled (0.5);
 * null when the layout's protection is not known.
 */
export const protectionAfter = (old: PoolDisk): number | null =>
  groupCanLose(old.group.layout, old.group.entries.length);
