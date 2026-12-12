// SPDX-License-Identifier: GPL-3.0-or-later
// The Rsync server page's own rules (docs/design/redesign-services.md 2 and 5; services design 0.11,
// 9). Pure, so every case is tested.
//
// - The page holds one draft: the switch. It counts as one change in the save bar only while it
//   differs from what was read. Offering, changing and stopping a folder are not in the draft: their
//   dialogs write when pressed, because a sign-in holds a password that never waits in a save bar
//   (services 0.8, UI-6).
// - Saving is one write, read-change-write: Rsyncd.getSettings just before, then Rsyncd.setSettings
//   with `port` and `extraoptions` as just read and only `enable` changed (rsyncdSettingsRequest).
// - The folders offered: each module with its shared folder, problems first (a deleted folder, a
//   folder that opens without a password, a folder turned off for itself), then by name.
import type {
  RsyncdModuleRow,
  RsyncdSettings,
  SharedFolder,
} from "@atrium-ui/react-api-omv/generated";

/** What the reader changed: the switch, or null while it is still the stored value. */
export interface RsyncdDraft {
  enable: boolean | null;
}

export const EMPTY_RSYNCD_DRAFT: RsyncdDraft = { enable: null };

/** The draft's changes against what was read: the switch's new value when it differs. */
export interface RsyncdChanges {
  enable?: boolean;
  count: number;
}

export function rsyncdChanges(
  settings: Pick<RsyncdSettings, "enable">,
  draft: RsyncdDraft,
): RsyncdChanges {
  return draft.enable !== null && draft.enable !== settings.enable
    ? { enable: draft.enable, count: 1 }
    : { count: 0 };
}

/** One row of the folders offered. */
export interface RsyncdRow {
  module: RsyncdModuleRow;
  /** Its shared folder in ShareMgmt.getList; undefined when it is gone or not read. */
  folder: SharedFolder | undefined;
  /** The folder's name: from the folder, else the module's computed name. */
  name: string;
  /** The folder is gone from the list (read, and not found). */
  gone: boolean;
  /** Offered with no name and password asked: any computer allowed in can copy without one. */
  open: boolean;
}

/** The rank of a row: problems first (gone, open without a password, turned off), then the rest. */
const rank = (row: RsyncdRow) =>
  row.gone ? 0 : row.open ? 1 : row.module.enable ? 3 : 2;

/** Each module with its folder, problems first, then by name. */
export function rsyncdRows(
  modules: readonly RsyncdModuleRow[],
  folders: readonly SharedFolder[] | undefined,
): RsyncdRow[] {
  const rows = modules.map((module): RsyncdRow => {
    const folder = folders?.find((f) => f.uuid === module.sharedfolderref);
    return {
      module,
      folder,
      name: folder?.name ?? module.sharedfoldername,
      gone: folders !== undefined && folder === undefined,
      open: module.enable && !module.authusers,
    };
  });
  return rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * The folders that rsync clients can reach while the server runs: offered, turned on for the folder,
 * and the folder exists. The count, and what turning the server off cuts.
 */
export const reachableRows = (rows: readonly RsyncdRow[]): RsyncdRow[] =>
  rows.filter((r) => r.module.enable && !r.gone);

/** The folders that open without a password: a warning line each in the answer. */
export const openWithoutPassword = (rows: readonly RsyncdRow[]): RsyncdRow[] =>
  reachableRows(rows).filter((r) => r.open);
