// SPDX-License-Identifier: GPL-3.0-or-later
// The SMB page's own rules (docs/design/redesign-services.md 2 and 3; phase 5 shares design 4.4, 5;
// services design 0.11, 11.2). Pure, so every case is tested.
//
// - The page holds one draft: the switch and the workgroup. Each counts as one change in the save bar
//   only while it differs from what was read.
// - Saving is one write, read-change-write: SMB.getSettings just before, then SMB.setSettings with that
//   whole reply and only the changed fields replaced (0.11). Every other setting keeps its value.
// - Turning SMB on is refused while the NAS's short name is longer than 15 characters (4.4); the
//   workgroup follows OMV's NetBIOS-name rule (11.2).
// - The shared folders table: each SMB share with its shared folder, problems first (a deleted folder,
//   a share turned off for its folder), then by name.
import type {
  SharedFolder,
  SmbSetSettingsRequest,
  SmbSettings,
  SmbShareRow,
} from "@atrium-ui/react-api-omv/generated";
import { hostRule, workgroupValid } from "../sharedFolders/smbModel.ts";

/** What the reader changed; null where it is still the stored value. */
export interface SmbDraft {
  enable: boolean | null;
  workgroup: string | null;
}

export const EMPTY_SMB_DRAFT: SmbDraft = { enable: null, workgroup: null };

/** The draft's changes against what was read: each field set only when it differs. */
export interface SmbChanges {
  /** The new value of the switch, when it changed. */
  enable?: boolean;
  /** The new workgroup, when it changed. */
  workgroup?: string;
  count: number;
}

export function smbChanges(
  settings: Pick<SmbSettings, "enable" | "workgroup">,
  draft: SmbDraft,
): SmbChanges {
  const changes: SmbChanges = { count: 0 };
  if (draft.enable !== null && draft.enable !== settings.enable) {
    changes.enable = draft.enable;
    changes.count += 1;
  }
  if (
    draft.workgroup !== null &&
    draft.workgroup !== (settings.workgroup ?? "")
  ) {
    changes.workgroup = draft.workgroup;
    changes.count += 1;
  }
  return changes;
}

/**
 * SMB.setSettings: the whole getSettings reply as just read, with only the changed fields replaced
 * (0.11). OMV keeps the stored fields its datamodel does not name.
 */
export function smbSaveRequest(
  read: SmbSettings,
  changes: Pick<SmbChanges, "enable" | "workgroup">,
): SmbSetSettingsRequest {
  return {
    ...read,
    ...(changes.enable === undefined ? {} : { enable: changes.enable }),
    ...(changes.workgroup === undefined
      ? {}
      : { workgroup: changes.workgroup }),
  } as SmbSetSettingsRequest;
}

/** What stops the save before it starts. */
export type SmbProblem =
  { kind: "workgroup" } | { kind: "hostTooLong"; host: string; length: number };

/**
 * The page's checks on the changes: the workgroup's rule, and the name rule when SMB is turned on
 * (with the NAS's name as last read; the save reads it again before it writes).
 */
export function smbProblems(
  changes: Pick<SmbChanges, "enable" | "workgroup">,
  hostname: string | undefined,
): SmbProblem[] {
  const problems: SmbProblem[] = [];
  if (changes.workgroup !== undefined && !workgroupValid(changes.workgroup)) {
    problems.push({ kind: "workgroup" });
  }
  if (changes.enable === true && hostname !== undefined) {
    const rule = hostRule(hostname);
    if (!rule.ok) {
      problems.push({
        kind: "hostTooLong",
        host: rule.host,
        length: rule.length,
      });
    }
  }
  return problems;
}

/** One row of the shared folders table. */
export interface SmbRow {
  share: SmbShareRow;
  /** Its shared folder in ShareMgmt.getList; undefined when it is gone or not read. */
  folder: SharedFolder | undefined;
  /** The folder's name: from the folder, else the share's computed name. */
  name: string;
  /** The folder is gone from the list (read, and not found). */
  gone: boolean;
}

/** Each share with its folder, problems first (gone, then turned off), then by name. */
export function smbRows(
  shares: readonly SmbShareRow[],
  folders: readonly SharedFolder[] | undefined,
): SmbRow[] {
  const rows = shares.map((share): SmbRow => {
    const folder = folders?.find((f) => f.uuid === share.sharedfolderref);
    return {
      share,
      folder,
      name: folder?.name ?? share.sharedfoldername,
      gone: folders !== undefined && folder === undefined,
    };
  });
  const rank = (row: SmbRow) => (row.gone ? 0 : row.share.enable ? 2 : 1);
  return rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** The folders that SMB clients can open when SMB is on: shares turned on, folders that exist. */
export const openRows = (rows: readonly SmbRow[]): SmbRow[] =>
  rows.filter((r) => r.share.enable && !r.gone);

/** The shared folders that have no SMB share yet, by name: "Share a folder…" lists them. */
export function notSharedFolders(
  folders: readonly SharedFolder[],
  shares: readonly SmbShareRow[],
): SharedFolder[] {
  const shared = new Set(shares.map((s) => s.sharedfolderref));
  return folders
    .filter((f) => !shared.has(f.uuid))
    .sort((a, b) => a.name.localeCompare(b.name));
}
