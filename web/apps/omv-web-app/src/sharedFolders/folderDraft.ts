// SPDX-License-Identifier: GPL-3.0-or-later
// A shared folder's page saves once (redesign-shares 3.7, owner-agreed 7.1): every change on the page
// (the description, who can open it, the Windows and Mac rows, the Linux rows) is held here as one
// draft against what was read, counted by the save bar, checked across the whole result, and written
// as an ordered list of steps. Pure, so every combination is tested.
//
// The draft holds only what the reader changed; everything else follows the reads. A step that was
// saved is taken out of the draft by the page, so after a failure the draft is exactly what is still
// to save, and "Try again" plans from it again: it starts at the write that failed (3.7). Turning
// Windows and Mac or Linux sharing on for the whole NAS is the one step that outlives its part of the
// draft (the share is saved, the switch for the NAS failed), so it is kept as owed.
//
// The rules are the shares slice's (phase-5-shares 0.4, 0.9, 0.10) and the NFS slice's (services 0.4,
// 0.5, 0.10, 0.11), applied to the page as a whole:
// - sharing with Windows and Mac while nobody has access, guest access off, is refused (7.3); the
//   page never grants access for the reader. It is checked only when the save touches access or the
//   Windows and Mac rows, so a description or Linux change is never held back by it;
// - every write is read, change, write: the folder's row, the share and the NFS entries are read just
//   before (0.10), and a change made elsewhere since the page read them stops the save.
import type {
  NfsSettings,
  NfsShare,
  NfsShareRow,
  SharedFolder,
  SharedFolderPrivilegeEntry,
  SharedFolderPrivileges,
  SmbSettings,
  SmbShareRow,
} from "@omv-webui/react-api-omv/generated";
import {
  checkComputer,
  sameClient,
  type ClientValue,
} from "../services/clientRules.ts";
import {
  entryAccess,
  entryRefusal,
  folderRefusal,
  hasVersions,
  type AccessChoice,
  type EntryRefusal,
  type FolderRefusal,
} from "../services/nfsModel.ts";
import {
  anyoneHasAccess,
  changedElsewhere,
  changedRows,
  entriesOf,
  privilegesToSave,
  type AccessModel,
  type AccessRow,
} from "./accessModel.ts";
import { NO_ACCESS_DRAFT, type AccessDraft } from "./folderPage.ts";
import { descriptionProblem } from "./nameRules.ts";
import { folderChanged } from "./shareActions.ts";
import {
  guestMode,
  hostRule,
  NEW_RECYCLE_DAYS,
  recycleChoiceOf,
  recycleDaysOf,
  shareOf,
  type GuestMode,
  type RecycleChoice,
} from "./smbModel.ts";

// ---- The draft ------------------------------------------------------------------------------------

/** The Windows and Mac rows as the reader set them (3.4). */
export interface SmbChoice {
  /** "Share with Windows and Mac computers". */
  shared: boolean;
  browseable: boolean;
  readonly: boolean;
  /** "allow" when the guest switch is on; "only" kept while the reader leaves it as set (P9). */
  guest: GuestMode;
  recycle: RecycleChoice;
  /**
   * A share turned off for this folder in the classic interface, whose record goes (the delete
   * section's "Turn off sharing" on such a share). Its switch is off either way.
   */
  forget: boolean;
}

/** How a new Linux entry lets computers in (3.5, 7.4). */
export type NfsReach = "home" | "one" | "any";

/** A Linux entry the reader is adding. */
export interface NfsNewEntry {
  /** Stable while it is drafted: "new-1". Never sent. */
  key: string;
  reach: NfsReach;
  /** "One computer": its address or name, as typed. */
  text: string;
  access: AccessChoice;
}

/** The Linux rows as the reader changed them, against the stored entries. */
export interface NfsDraft {
  /** Stored entries to remove, by `uuid`. */
  removed: readonly string[];
  /** Stored entries whose access changes, by `uuid`. */
  access: Readonly<Record<string, AccessChoice>>;
  added: readonly NfsNewEntry[];
}

/** A new entry's first shape: the NAS's own network when it is known (7.4), else one computer. */
export function newNfsEntry(
  key: string,
  homeNetwork: string | null,
): NfsNewEntry {
  return {
    key,
    reach: homeNetwork === null ? "one" : "home",
    text: "",
    access: "ro",
  };
}

export const NO_NFS_DRAFT: NfsDraft = { removed: [], access: {}, added: [] };

export interface FolderDraft {
  /** The description as typed; null while unchanged. */
  description: string | null;
  access: AccessDraft;
  /** The Windows and Mac rows; null while unchanged. */
  smb: SmbChoice | null;
  nfs: NfsDraft;
  /** The share is saved and turning Windows and Mac sharing on for the NAS is still to do. */
  smbOnOwed: boolean;
  /** An entry is saved and turning Linux sharing on for the NAS is still to do. */
  nfsOnOwed: boolean;
}

export const EMPTY_DRAFT: FolderDraft = {
  description: null,
  access: NO_ACCESS_DRAFT,
  smb: null,
  nfs: NO_NFS_DRAFT,
  smbOnOwed: false,
  nfsOnOwed: false,
};

/** The Windows and Mac rows as the share stands: a new share's defaults when there is none. */
export function smbChoiceOf(share: SmbShareRow | undefined): SmbChoice {
  if (share === undefined) {
    return {
      shared: false,
      browseable: true,
      readonly: false,
      guest: "no",
      recycle: { on: false, days: String(NEW_RECYCLE_DAYS) },
      forget: false,
    };
  }
  return {
    shared: share.enable,
    browseable: share.browseable,
    readonly: share.readonly,
    guest: guestMode(share.guest),
    recycle: recycleChoiceOf(share),
    forget: false,
  };
}

/** One change to the Windows and Mac rows, for the save bar's words. */
export type SmbChange =
  /** Shared, or turned on again where it was turned off for this folder. */
  | "on"
  /** "Stop sharing" (old 4.5): the share's record goes; the files stay. */
  | "stop"
  | "browseable"
  | "readonly"
  | "guest"
  | "recycle";

const sameRecycle = (a: RecycleChoice, b: RecycleChoice): boolean =>
  a.on === b.on && (!a.on || recycleDaysOf(a.days) === recycleDaysOf(b.days));

/** What the reader changed in the Windows and Mac rows. */
export function smbChanges(
  share: SmbShareRow | undefined,
  choice: SmbChoice | null,
): SmbChange[] {
  if (choice === null) {
    return [];
  }
  const stored = smbChoiceOf(share);
  if (
    share !== undefined &&
    (choice.forget || (stored.shared && !choice.shared))
  ) {
    return ["stop"];
  }
  if (!stored.shared) {
    return choice.shared ? ["on"] : [];
  }
  const changes: SmbChange[] = [];
  if (choice.browseable !== stored.browseable) {
    changes.push("browseable");
  }
  if (choice.readonly !== stored.readonly) {
    changes.push("readonly");
  }
  if (choice.guest !== stored.guest) {
    changes.push("guest");
  }
  if (!sameRecycle(choice.recycle, stored.recycle)) {
    changes.push("recycle");
  }
  return changes;
}

// ---- What is changed (3.7) ------------------------------------------------------------------------

/** What the page reads that the draft is measured against. */
export interface FolderBase {
  folder: SharedFolder;
  /** The access join (accessModel); undefined while the people and groups are read. */
  model: AccessModel | undefined;
  /** The folder's SMB share; undefined when it has none. */
  share: SmbShareRow | undefined;
  /** The folder's NFS entries, in OMV's order. */
  entries: readonly NfsShareRow[];
}

export interface FolderChanges {
  description: boolean;
  /** The access rows changed, in the grid's order. */
  access: AccessRow[];
  smb: SmbChange[];
  nfs: {
    removed: NfsShareRow[];
    access: { entry: NfsShareRow; access: AccessChoice }[];
    added: NfsNewEntry[];
  };
  smbOn: boolean;
  nfsOn: boolean;
  /** How many changes the bar counts: each access row, each Windows and Mac row, each Linux entry. */
  count: number;
}

export function folderChanges(
  base: FolderBase,
  draft: FolderDraft,
): FolderChanges {
  const description =
    draft.description !== null && draft.description !== base.folder.comment;
  const access =
    base.model === undefined
      ? []
      : changedRows(base.model, draft.access.choices);
  const smb = smbChanges(base.share, draft.smb);
  const removed = base.entries.filter((e) =>
    draft.nfs.removed.includes(e.uuid),
  );
  const changedAccess = base.entries.flatMap((entry) => {
    const chosen = draft.nfs.access[entry.uuid];
    if (chosen === undefined || draft.nfs.removed.includes(entry.uuid)) {
      return [];
    }
    const stored = entryAccess(entry);
    return stored.kind === chosen ? [] : [{ entry, access: chosen }];
  });
  const added = [...draft.nfs.added];
  const count =
    (description ? 1 : 0) +
    access.length +
    smb.length +
    removed.length +
    changedAccess.length +
    added.length +
    (draft.smbOnOwed ? 1 : 0) +
    (draft.nfsOnOwed ? 1 : 0);
  return {
    description,
    access,
    smb,
    nfs: { removed, access: changedAccess, added },
    smbOn: draft.smbOnOwed,
    nfsOn: draft.nfsOnOwed,
    count,
  };
}

// ---- Checked across the page (0.9, 7.3) -----------------------------------------------------------

/** The client a new entry sends, or null while it is not valid. */
export function newEntryClient(
  entry: Pick<NfsNewEntry, "reach" | "text">,
  homeNetwork: string | null,
): string | null {
  switch (entry.reach) {
    case "home":
      return homeNetwork;
    case "any":
      return "*";
    case "one": {
      const check = checkComputer(entry.text);
      return check.ok ? check.client : null;
    }
  }
}

/** The ClientValue the NFS checks take, for a new entry (services 0.4). */
export function newEntryValue(
  entry: Pick<NfsNewEntry, "reach" | "text">,
  homeNetwork: string | null,
): ClientValue {
  switch (entry.reach) {
    case "home":
      return { choice: "network", text: homeNetwork ?? "" };
    case "any":
      return { choice: "any", text: "" };
    case "one":
      return { choice: "one", text: entry.text };
  }
}

/** One thing to fix before the save can start, with where it is on the page. */
export type DraftProblem =
  /** The description is longer than 255 characters. */
  | { kind: "description" }
  /** Shared with Windows and Mac, guest access off, and nobody may open it (7.3). */
  | { kind: "nobody" }
  /** Turning Windows and Mac sharing on, with a NAS name over 15 characters (4.4). */
  | { kind: "hostTooLong"; host: string; length: number }
  /** The recycle bin's days are not a whole number from 0 to 3650. */
  | { kind: "recycleDays" }
  /** A new Linux entry's computer is not one address or name. */
  | { kind: "nfsAddress"; key: string }
  /** "Computers on my home network" while the NAS's own network is not known. */
  | { kind: "nfsHome"; key: string }
  /** A new Linux entry lets in computers another entry of the folder already lets in. */
  | { kind: "nfsDuplicate"; key: string; client: string }
  /** The folder cannot be shared over NFS (a space in its name or folder, or not OK). */
  | { kind: "nfsFolder"; refusal: FolderRefusal };

/** Who could open it after the save: the list it would hold, shared or not, and guest access. */
interface Outcome {
  list: readonly { perms: number }[];
  shared: boolean;
  guest: GuestMode;
}

function outcome(
  base: Pick<FolderBase, "folder" | "model" | "share">,
  draft: FolderDraft,
): Outcome {
  const list =
    base.model === undefined
      ? entriesOf(base.folder.privileges)
      : privilegesToSave(base.model, draft.access.choices);
  const choice = draft.smb ?? smbChoiceOf(base.share);
  return {
    list,
    shared: choice.shared && !choice.forget,
    guest: choice.guest,
  };
}

/** Shared with Windows and Mac, guest access off, and nobody given access (0.9, 7.3). */
const nobodyWhileShared = (o: Outcome): boolean =>
  o.shared && o.guest === "no" && !anyoneHasAccess(o.list);

/**
 * What stops the save before anything is read again, from the page's own reads: the first problem
 * of each part, in the page's order. `smbOn` is whether Windows and Mac sharing is on for the NAS
 * (undefined while not known); `hostname` the NAS's name.
 */
export function draftProblems(input: {
  base: FolderBase;
  draft: FolderDraft;
  changes: FolderChanges;
  smbOn: boolean | undefined;
  hostname: string | undefined;
  homeNetwork: string | null;
  /** Whether the folder is OK as the page reads it (0.3). */
  folderOk: boolean;
}): DraftProblem[] {
  const { base, draft, changes } = input;
  const problems: DraftProblem[] = [];
  if (
    changes.description &&
    descriptionProblem(draft.description ?? "") !== null
  ) {
    problems.push({ kind: "description" });
  }
  if (
    (changes.access.length > 0 || changes.smb.length > 0) &&
    nobodyWhileShared(outcome(base, draft))
  ) {
    problems.push({ kind: "nobody" });
  }
  const smb = draft.smb;
  if (smb !== null && changes.smb.length > 0 && changes.smb[0] !== "stop") {
    if (input.smbOn === false && input.hostname !== undefined) {
      const rule = hostRule(input.hostname);
      if (!rule.ok) {
        problems.push({
          kind: "hostTooLong",
          host: rule.host,
          length: rule.length,
        });
      }
    }
    if (smb.recycle.on && recycleDaysOf(smb.recycle.days) === null) {
      problems.push({ kind: "recycleDays" });
    }
  }
  const added = draft.nfs.added;
  if (added.length > 0) {
    const refused = folderRefusal(base.folder, input.folderOk);
    if (refused !== null) {
      problems.push({ kind: "nfsFolder", refusal: refused });
    }
  }
  const kept = base.entries
    .filter((e) => !draft.nfs.removed.includes(e.uuid))
    .map((e) => e.client);
  const seen: string[] = [...kept];
  for (const entry of added) {
    const client = newEntryClient(entry, input.homeNetwork);
    if (client === null) {
      problems.push(
        entry.reach === "home"
          ? { kind: "nfsHome", key: entry.key }
          : { kind: "nfsAddress", key: entry.key },
      );
      continue;
    }
    if (seen.some((other) => sameClient(other, client))) {
      problems.push({ kind: "nfsDuplicate", key: entry.key, client });
      continue;
    }
    seen.push(client);
  }
  return problems;
}

// ---- The writes, in order (3.7) -------------------------------------------------------------------

export type SaveStep =
  /** ShareMgmt.set with the folder's row read just before and the new description. */
  | { kind: "description"; comment: string }
  /** ShareMgmt.setPrivileges: the whole list as the rows now show it. */
  | { kind: "access"; list: SharedFolderPrivilegeEntry[] }
  /** SMB.setShare: a new share (`shareUuid` null) or the stored one read with SMB.getShare. */
  | { kind: "smbShare"; shareUuid: string | null; choice: SmbChoice }
  /** SMB.deleteShare: stop sharing; no file is touched. */
  | { kind: "smbStop"; shareUuid: string }
  /** SMB.setSettings with `enable` true, from the settings read just before. */
  | { kind: "smbOn" }
  /** NFS.deleteShare. */
  | { kind: "nfsRemove"; uuid: string; client: string }
  /** NFS.setShare on the stored entry read with NFS.getShare, only its access changed. */
  | { kind: "nfsAccess"; uuid: string; client: string; access: AccessChoice }
  /** NFS.setShare, new. */
  | { kind: "nfsAdd"; key: string; client: string; access: AccessChoice }
  /** NFS.setSettings with `enable` true. */
  | { kind: "nfsOn" };

/**
 * The writes of a save, in 3.7's order: the description, access, Windows and Mac (and turning it on
 * for the NAS), Linux (removals, changes, then new entries, and turning it on for the NAS). Call it
 * only when draftProblems is empty: a new entry whose client is not valid is left out.
 */
export function planSteps(input: {
  base: FolderBase;
  draft: FolderDraft;
  changes: FolderChanges;
  smbOn: boolean | undefined;
  nfsOn: boolean | undefined;
  homeNetwork: string | null;
}): SaveStep[] {
  const { base, draft, changes } = input;
  const steps: SaveStep[] = [];
  if (changes.description) {
    steps.push({ kind: "description", comment: draft.description ?? "" });
  }
  if (changes.access.length > 0 && base.model !== undefined) {
    steps.push({
      kind: "access",
      list: privilegesToSave(base.model, draft.access.choices),
    });
  }
  const choice = draft.smb;
  if (choice !== null && changes.smb.length > 0) {
    if (changes.smb[0] === "stop" && base.share !== undefined) {
      steps.push({ kind: "smbStop", shareUuid: base.share.uuid });
    } else {
      steps.push({
        kind: "smbShare",
        shareUuid: base.share?.uuid ?? null,
        choice,
      });
      if (input.smbOn === false) {
        steps.push({ kind: "smbOn" });
      }
    }
  }
  if (draft.smbOnOwed && !steps.some((s) => s.kind === "smbOn")) {
    steps.push({ kind: "smbOn" });
  }
  for (const entry of changes.nfs.removed) {
    steps.push({ kind: "nfsRemove", uuid: entry.uuid, client: entry.client });
  }
  for (const { entry, access } of changes.nfs.access) {
    steps.push({
      kind: "nfsAccess",
      uuid: entry.uuid,
      client: entry.client,
      access,
    });
  }
  let adding = false;
  for (const entry of changes.nfs.added) {
    const client = newEntryClient(entry, input.homeNetwork);
    if (client !== null) {
      adding = true;
      steps.push({
        kind: "nfsAdd",
        key: entry.key,
        client,
        access: entry.access,
      });
    }
  }
  if ((adding && input.nfsOn === false) || draft.nfsOnOwed) {
    steps.push({ kind: "nfsOn" });
  }
  return steps;
}

// ---- Read again just before the writes (0.10) -----------------------------------------------------

/** What is read again immediately before the first write. */
export interface SaveReads {
  folders: readonly SharedFolder[];
  shares: readonly SmbShareRow[];
  smbSettings: Pick<SmbSettings, "enable">;
  nfsShares: readonly NfsShare[];
  nfsSettings: Pick<NfsSettings, "enable" | "versions">;
}

export type SaveRefusal =
  /** The folder is not on the list any more. */
  | { kind: "gone" }
  /** The folder, its share or its Linux entries changed elsewhere since the page read them. */
  | { kind: "changed" }
  /** Access changed elsewhere: "Show the current access" carries the reader's changes onto it. */
  | { kind: "accessChanged"; now: SharedFolderPrivileges | undefined }
  /** Shared with Windows and Mac, guest access off, nobody given access (7.3). */
  | { kind: "nobody" }
  | { kind: "hostTooLong"; host: string; length: number }
  /** A new Linux entry refused by the NFS slice's checks (duplicate, the folder, no version). */
  | { kind: "nfs"; refusal: EntryRefusal };

/**
 * 0.9 and 0.10 on what was just read, for the steps about to run. `openedOn` is the stored access the
 * rows were changed on; `before` the folder, share and entries as the page read them.
 */
export function recheck(input: {
  before: Pick<FolderBase, "folder" | "share" | "entries">;
  openedOn: SharedFolderPrivileges | undefined;
  steps: readonly SaveStep[];
  now: SaveReads;
  hostname: string | undefined;
  folderOk: boolean;
  homeNetwork: string | null;
}): SaveRefusal | null {
  const { before, steps, now } = input;
  const folder = now.folders.find((f) => f.uuid === before.folder.uuid);
  if (folder === undefined) {
    return { kind: "gone" };
  }
  if (folderChanged(before.folder, folder)) {
    return { kind: "changed" };
  }
  const has = (kind: SaveStep["kind"]) => steps.some((s) => s.kind === kind);
  const accessStep = steps.find(
    (s): s is Extract<SaveStep, { kind: "access" }> => s.kind === "access",
  );
  if (
    accessStep !== undefined &&
    changedElsewhere(input.openedOn, folder.privileges)
  ) {
    return { kind: "accessChanged", now: folder.privileges };
  }
  const share = shareOf(now.shares, folder.uuid);
  const smbStep = steps.find(
    (s): s is Extract<SaveStep, { kind: "smbShare" | "smbStop" }> =>
      s.kind === "smbShare" || s.kind === "smbStop",
  );
  if (smbStep !== undefined && share?.uuid !== before.share?.uuid) {
    return { kind: "changed" };
  }
  if (accessStep !== undefined || smbStep !== undefined) {
    const list = accessStep?.list ?? entriesOf(folder.privileges);
    const shared =
      smbStep === undefined
        ? share?.enable === true
        : smbStep.kind === "smbShare";
    const guest =
      smbStep?.kind === "smbShare"
        ? smbStep.choice.guest
        : guestMode(share?.guest ?? "no");
    if (nobodyWhileShared({ list, shared, guest })) {
      return { kind: "nobody" };
    }
  }
  if (has("smbOn") && !now.smbSettings.enable && input.hostname !== undefined) {
    const rule = hostRule(input.hostname);
    if (!rule.ok) {
      return { kind: "hostTooLong", host: rule.host, length: rule.length };
    }
  }
  const mine = now.nfsShares.filter((s) => s.sharedfolderref === folder.uuid);
  for (const step of steps) {
    if (
      (step.kind === "nfsRemove" || step.kind === "nfsAccess") &&
      !mine.some((s) => s.uuid === step.uuid && s.client === step.client)
    ) {
      return { kind: "changed" };
    }
  }
  const removing = steps.flatMap((s) =>
    s.kind === "nfsRemove" ? [s.uuid] : [],
  );
  const kept: NfsShare[] = now.nfsShares.filter(
    (s) => !removing.includes(s.uuid),
  );
  for (const step of steps) {
    if (step.kind !== "nfsAdd") {
      continue;
    }
    const checked = entryRefusal({
      folderUuid: folder.uuid,
      folders: now.folders,
      ok: input.folderOk,
      shares: kept,
      settings: now.nfsSettings,
      value: {
        choice: step.client === "*" ? "any" : clientChoice(step.client),
        text: step.client,
      },
    });
    if ("refusal" in checked) {
      return { kind: "nfs", refusal: checked.refusal };
    }
    kept.push({
      uuid: step.key,
      sharedfolderref: folder.uuid,
      mntentref: "",
      client: checked.client,
      options: step.access,
    } as NfsShare);
  }
  if (
    has("nfsOn") &&
    !now.nfsSettings.enable &&
    !hasVersions(now.nfsSettings)
  ) {
    return { kind: "nfs", refusal: { kind: "noVersions" } };
  }
  return null;
}

/** "one" for an address or a name, "network" for anything with a prefix. */
const clientChoice = (client: string): "one" | "network" =>
  client.includes("/") ? "network" : "one";

// ---- Running the steps ----------------------------------------------------------------------------

export type StepStatus = "waiting" | "running" | "done" | "failed";

export interface RunResult {
  /** The index of the step that failed, or null when every step was written. */
  failedAt: number | null;
  error?: unknown;
}

/**
 * Runs the steps one after another through `write`, telling each change of state to `onStatus`. A
 * failure stops there (3.7): the steps before it are written, the rest are not tried. Nothing is
 * retried (UI-14).
 */
export async function runSteps(
  steps: readonly SaveStep[],
  write: (step: SaveStep, index: number) => Promise<void>,
  onStatus: (index: number, status: StepStatus) => void,
): Promise<RunResult> {
  for (const [index, step] of steps.entries()) {
    onStatus(index, "running");
    try {
      await write(step, index);
    } catch (error) {
      onStatus(index, "failed");
      return { failedAt: index, error };
    }
    onStatus(index, "done");
  }
  return { failedAt: null };
}

// ---- The draft after a step was written -----------------------------------------------------------

/** The draft with a written step's part taken out: what is still to save (3.7). */
export function afterStep(draft: FolderDraft, step: SaveStep): FolderDraft {
  switch (step.kind) {
    case "description":
      return { ...draft, description: null };
    case "access":
      return { ...draft, access: NO_ACCESS_DRAFT };
    case "smbShare":
      // Turning it on for the NAS comes next when it was off; it is owed until it is written.
      return { ...draft, smb: null };
    case "smbStop":
      return { ...draft, smb: null };
    case "smbOn":
      return { ...draft, smbOnOwed: false };
    case "nfsRemove":
      return {
        ...draft,
        nfs: {
          ...draft.nfs,
          removed: draft.nfs.removed.filter((u) => u !== step.uuid),
        },
      };
    case "nfsAccess": {
      const { [step.uuid]: _done, ...access } = draft.nfs.access;
      return { ...draft, nfs: { ...draft.nfs, access } };
    }
    case "nfsAdd":
      return {
        ...draft,
        nfs: {
          ...draft.nfs,
          added: draft.nfs.added.filter((e) => e.key !== step.key),
        },
      };
    case "nfsOn":
      return { ...draft, nfsOnOwed: false };
  }
}

/**
 * The owed switches after a run stopped at `failedAt`: when the step that failed is turning sharing on
 * for the NAS, its share or entry is saved, so the switch is still to do.
 */
export function owedAfter(
  draft: FolderDraft,
  steps: readonly SaveStep[],
  failedAt: number,
): FolderDraft {
  const failed = steps[failedAt];
  if (failed?.kind === "smbOn") {
    return { ...draft, smbOnOwed: true };
  }
  if (failed?.kind === "nfsOn") {
    return { ...draft, nfsOnOwed: true };
  }
  return draft;
}

/** Whether the draft holds anything at all (the page then reads again on focus, 2.1). */
export const draftEmpty = (draft: FolderDraft): boolean =>
  draft.description === null &&
  Object.keys(draft.access.choices).length === 0 &&
  draft.smb === null &&
  draft.nfs.removed.length === 0 &&
  Object.keys(draft.nfs.access).length === 0 &&
  draft.nfs.added.length === 0 &&
  !draft.smbOnOwed &&
  !draft.nfsOnOwed;
