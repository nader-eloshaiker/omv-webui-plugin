// SPDX-License-Identifier: GPL-3.0-or-later
// What the NFS pages keep in memory for the session (phase 5 services design 0.3, 0.9, 0.10): whether
// the NFS page saved the on or off switch, the folders whose entries this session saved (the pending
// mark: "Not applied yet." beside a folder's NFS section and its rows on the NFS page, while `nfs` is
// pending). In memory only (UI-13); emptied when the session ends (app.ts). Folders are kept by their `uuid`.
import { savedMarks } from "../pending/savedMarks.ts";
import { createMemoryStore } from "../shell/memoryStore.ts";
import { NFS_MODULE } from "./nfsModel.ts";

export interface NfsSessionState {
  /** The NFS page, or a save that turned NFS on, saved the switch since the last apply. */
  switchSaved: boolean;
  /** The folders whose entries were saved since the last apply, by `uuid`. */
  saved: readonly string[];
}

const INITIAL: NfsSessionState = { switchSaved: false, saved: [] };

export const nfsSession = createMemoryStore<NfsSessionState>(INITIAL);

/** Once `nfs` is not pending any more (an apply or an undo ran), the marks are forgotten (savedMarks.ts). */
const marks = savedMarks.track([NFS_MODULE], () =>
  nfsSession.set((s) =>
    s.saved.length === 0 && !s.switchSaved
      ? {}
      : { saved: [], switchSaved: false },
  ),
);

/** The switch was saved (on or off). */
export const recordNfsSwitch = (): void => {
  marks.saved();
  nfsSession.set((s) => (s.switchSaved ? {} : { switchSaved: true }));
};

/** A folder's entries were saved (let in, changed, stopped). */
export const recordNfsSaved = (folderUuid: string): void => {
  marks.saved();
  nfsSession.set((s) =>
    s.saved.includes(folderUuid) ? {} : { saved: [...s.saved, folderUuid] },
  );
};

/** The switch's pending mark (1.2 item 3). */
export const nfsSwitchPending = (
  state: Pick<NfsSessionState, "switchSaved">,
  pending: readonly string[],
): boolean => state.switchSaved && pending.includes(NFS_MODULE);

/** A folder's pending mark (0.9). */
export const nfsFolderPending = (
  state: Pick<NfsSessionState, "saved">,
  folderUuid: string,
  pending: readonly string[],
): boolean => state.saved.includes(folderUuid) && pending.includes(NFS_MODULE);
