// SPDX-License-Identifier: GPL-3.0-or-later
// The check the delete dialog makes before it shows anything (phase 5 shares design 8.2; 0.7, 0.9;
// P13, P15), for a folder's page and for the Shared folders list alike: ShareMgmt.getList,
// SMB.getShareList, FileSystemMgmt.getList and the pending modules read again, the home-folder setting
// (phase 5 users design 13.1), and the folder's NFS entries, rsync server folder and copy jobs
// (phase 5 services design 2.7). It fails closed: a read that failed refuses with its message.
import type { SharedFolder } from "@atrium-ui/react-api-omv/generated";
import { Trans, useTranslation } from "react-i18next";
import { FolderNameText } from "../components/atoms/FolderNameText.tsx";
import { ShareDeleteBlockers } from "../components/organisms/ShareDeleteBlockers.tsx";
import type { ShareDeleteCheck } from "../components/organisms/ShareDeleteDialog.tsx";
import { holdsHomeFolders } from "../homeFolders/homeModel.ts";
import type { ServiceReads } from "../services/folderUses.ts";
import type { DeleteWay } from "../sharedFolders/deleteRun.ts";
import {
  deleteBlockers,
  folderChanged,
  folderFs,
  type ListRead,
} from "../sharedFolders/shareActions.ts";
import { runningOn } from "../sharedFolders/sharesSession.ts";
import { useGroupsRereads } from "./useGroupsApi.ts";
import { useSharesApi } from "./useSharesApi.ts";

const settle = <T,>(read: Promise<T[]>): Promise<ListRead<T>> =>
  read.then(
    (data) => ({ data, failed: false }),
    (error: unknown) => ({ data: undefined, failed: true, error }),
  );

export interface ShareDeleteCheckOptions {
  /** Reads the NFS entries, rsync server folders and copy jobs again (2.7). */
  recheckServices?: () => Promise<ServiceReads>;
  /** "Stop sharing…" beside the SMB refusal, on the folder's page (4.5). */
  onStopSharing?: () => void;
  /** Opened from the list: the SMB refusal points to the folder's page instead of "above". */
  fromList?: boolean;
}

export function useShareDeleteCheck() {
  const { t } = useTranslation();
  const api = useSharesApi();
  const rereads = useGroupsRereads();
  return async (
    folder: SharedFolder,
    forWay: DeleteWay,
    options: ShareDeleteCheckOptions = {},
  ): Promise<ShareDeleteCheck> => {
    const { recheckServices, onStopSharing, fromList = false } = options;
    const [list, sharesNow, fsNow, pendingNow, homeNow, servicesNow] =
      await Promise.all([
        settle(api.folders()),
        settle(api.shares()),
        settle(api.fileSystems()),
        api.pending().then(
          (p) => p,
          () => null,
        ),
        // Not read: `_used` still refuses the folder that holds them (0.7's "other").
        rereads.homeSettings().catch(() => undefined),
        recheckServices === undefined
          ? Promise.resolve(undefined)
          : recheckServices(),
      ]);
    if (list.failed || list.data === undefined) {
      return {
        kind: "refused",
        body: (
          <ShareDeleteBlockers
            blockers={[{ kind: "unread", error: list.error }]}
            folder={folder}
          />
        ),
      };
    }
    const now = list.data.find((f) => f.uuid === folder.uuid);
    if (now === undefined) {
      return { kind: "gone" };
    }
    if (folderChanged(folder, now)) {
      return {
        kind: "refused",
        body: (
          <Trans
            i18nKey="sharedFolder.changedElsewhere"
            components={{ folder: <FolderNameText value={folder.name} /> }}
          />
        ),
      };
    }
    const found = deleteBlockers({
      folder: now,
      folders: list,
      shares: sharesNow,
      fileSystems: fsNow,
      running: runningOn(folder.uuid),
      pending: pendingNow ?? [],
      homeFolders: holdsHomeFolders(homeNow, folder.uuid),
      services: servicesNow,
    });
    const refusing = forWay === "keep" ? found.keep : found.files;
    if (refusing.length > 0) {
      return {
        kind: "refused",
        body: (
          <ShareDeleteBlockers
            blockers={refusing}
            folder={now}
            onStopSharing={onStopSharing}
            fromList={fromList}
          />
        ),
      };
    }
    if (pendingNow === null) {
      return {
        kind: "refused",
        body: t("shareDelete.blocked.unread"),
      };
    }
    if (pendingNow.length > 0) {
      return { kind: "preflight", modules: pendingNow };
    }
    return {
      kind: "confirm",
      folder: now,
      fs: fsNow.data === undefined ? undefined : folderFs(now, fsNow.data),
    };
  };
}
