// SPDX-License-Identifier: GPL-3.0-or-later
// The calls behind a shared folder's one save (redesign-shares 3.7), from the generated hooks: the
// reads made immediately before the first write (0.10), and each step of folderDraft's plan written
// with the read it needs just before it (the folder's row for its description, the share with
// SMB.getShare, an NFS entry with NFS.getShare, the settings before turning sharing on for the NAS).
// After each write the list it changed is read again, so the page shows what is stored before that
// part leaves the draft. The pending marks are recorded per section (0.8). Nothing retries (UI-14);
// every write is x-omv-dirty, so the band follows centrally.
import {
  changedShareRequest as nfsChangedRequest,
  newShareRequest as nfsNewRequest,
} from "../services/nfsModel.ts";
import { recordNfsSaved } from "../services/nfsSession.ts";
import type { SaveReads, SaveStep } from "../sharedFolders/folderDraft.ts";
import { folderSetRequest } from "../sharedFolders/folderWrites.ts";
import { recordSaved, recordSmbSaved } from "../sharedFolders/sharesSession.ts";
import {
  changedShareRequest,
  newShareRequest,
  settingsRequest,
} from "../sharedFolders/smbModel.ts";
import { useNfsApi } from "./useNfsApi.ts";
import { turnNfsOn } from "./useNfsEntrySave.ts";
import { useSharesApi } from "./useSharesApi.ts";

/** A step that could not be written for a reason of its own, not the server's. */
export class StepRefused extends Error {
  readonly reason: "gone" | "noVersions";
  constructor(reason: "gone" | "noVersions") {
    super(reason);
    this.reason = reason;
  }
}

const quietly = (read: Promise<unknown>) => read.catch(() => undefined);

export function useFolderSave(folderUuid: string) {
  const api = useSharesApi();
  const nfs = useNfsApi();

  /** Everything 0.9 and 0.10 are checked on, read again at once. */
  const read = async (): Promise<SaveReads> => {
    const [folders, shares, smbSettings, nfsShares, nfsSettings] =
      await Promise.all([
        api.folders(),
        api.shares(),
        api.settings(),
        nfs.shares(),
        nfs.settings(),
      ]);
    return { folders, shares, smbSettings, nfsShares, nfsSettings };
  };

  const write = async (step: SaveStep): Promise<void> => {
    switch (step.kind) {
      case "description": {
        const row = (await api.folders()).find((f) => f.uuid === folderUuid);
        if (row === undefined) {
          throw new StepRefused("gone");
        }
        await api.setFolder(
          folderSetRequest(row, { kind: "description", comment: step.comment }),
        );
        recordSaved(folderUuid, "description");
        await quietly(api.folders());
        return;
      }
      case "access":
        await api.setPrivileges(folderUuid, step.list);
        recordSaved(folderUuid, "access");
        await quietly(api.folders());
        return;
      case "smbShare": {
        const { choice } = step;
        const choices = {
          browseable: choice.browseable,
          readonly: choice.readonly,
          guest: choice.guest,
          recycle: choice.recycle,
        };
        if (step.shareUuid === null) {
          await api.setShare(newShareRequest(folderUuid, choices));
        } else {
          const stored = await api.share(step.shareUuid);
          await api.setShare(
            changedShareRequest(stored, { ...choices, enable: true }),
          );
        }
        recordSaved(folderUuid, "sharing");
        await quietly(api.shares());
        return;
      }
      case "smbStop":
        await api.deleteShare(step.shareUuid);
        recordSaved(folderUuid, "sharing");
        await quietly(api.shares());
        return;
      case "smbOn": {
        const settings = await api.settings();
        if (!settings.enable) {
          await api.setSmbSettings(settingsRequest(settings, true));
          recordSmbSaved();
        }
        recordSaved(folderUuid, "sharing");
        await quietly(api.settings());
        return;
      }
      case "nfsRemove":
        await nfs.deleteShare(step.uuid);
        recordNfsSaved(folderUuid);
        await quietly(nfs.shares());
        return;
      case "nfsAccess": {
        const stored = await nfs.share(step.uuid);
        await nfs.setShare(nfsChangedRequest(stored, { options: step.access }));
        recordNfsSaved(folderUuid);
        await quietly(nfs.shares());
        return;
      }
      case "nfsAdd":
        await nfs.setShare(nfsNewRequest(folderUuid, step.client, step.access));
        recordNfsSaved(folderUuid);
        await quietly(nfs.shares());
        return;
      case "nfsOn": {
        const result = await turnNfsOn(nfs);
        if (!result.ok) {
          throw "error" in result
            ? result.error
            : new StepRefused("noVersions");
        }
        return;
      }
    }
  };

  /** After a run, every list the page shows read again (failures are the page's reads to show). */
  const reread = () =>
    Promise.allSettled([
      api.folders(),
      api.shares(),
      api.settings(),
      nfs.shares(),
      nfs.settings(),
    ]);

  return { read, write, reread };
}
