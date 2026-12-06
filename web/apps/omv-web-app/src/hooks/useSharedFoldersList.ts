// SPDX-License-Identifier: GPL-3.0-or-later
// What the Shared folders list reads (redesign-shares 2; phase 5 shares design 1.1) and what it makes
// of them: every folder, every SMB share and NFS entry, whether Windows and Mac sharing is on, the
// file systems (the worse of a folder's state and its file system's, 0.3, and the Storage column), and
// the people and groups OMV lists ("Who can open it", 7.2). Every read is the shared, whole-list cache
// entry the folder's page and the other shares pages use: read when the page opens, on Refresh, after
// an action and on window focus; nothing polls.
//
// Who can open each folder comes from its stored access, which ShareMgmt.getList already carries on
// every row (`privileges`), joined with the people and groups: no read per folder.
import { useMemo, useState } from "react";
import { fsName } from "../filesystems/fsModel.ts";
import { peopleIndex } from "../sharedFolders/accessModel.ts";
import { folderFs } from "../sharedFolders/shareActions.ts";
import { smbOn, smbState } from "../sharedFolders/smbModel.ts";
import {
  listState,
  reachOf,
  whoCanOpen,
  type FolderItem,
} from "../sharedFolders/table.ts";
import { useNfsShares } from "./useNfsReads.ts";
import {
  useSharedFoldersAll,
  useShareFileSystems,
  useShareServices,
  useSharesSystem,
  useSmbSettings,
  useSmbShares,
  useUserAccounts,
  useUserGroups,
} from "./useSharesReads.ts";

/** A file system's name as words, for the group heading's key and the search. */
function storageWords(
  fs: Parameters<typeof fsName>[0] | undefined,
  device: string,
): string {
  if (fs === undefined) {
    return device;
  }
  const name = fsName(fs);
  return name.kind === "label" ? name.text : name.device;
}

export function useSharedFoldersList() {
  const options = { focus: true };
  const folders = useSharedFoldersAll(options);
  const shares = useSmbShares(options);
  const nfs = useNfsShares(options);
  const settings = useSmbSettings(options);
  const services = useShareServices(options);
  const fileSystems = useShareFileSystems(options);
  const users = useUserAccounts(options);
  const groups = useUserGroups(options);
  const system = useSharesSystem();
  const [refreshing, setRefreshing] = useState(false);

  const pending = useMemo(() => system.pending ?? [], [system.pending]);
  const smb = smbState(
    {
      data: settings.data,
      failed: settings.isError && settings.data === undefined,
      error: settings.error,
    },
    {
      data: services.data?.data,
      failed: services.isError && services.data === undefined,
      error: services.error,
    },
    pending,
  );
  const on = smbOn(smb);

  const userRows = users.data?.data;
  const groupRows = groups.data?.data;
  const people = useMemo(
    () =>
      userRows === undefined || groupRows === undefined
        ? undefined
        : peopleIndex(userRows, groupRows),
    [userRows, groupRows],
  );
  const peopleRead =
    people ??
    ((users.isError && userRows === undefined) ||
    (groups.isError && groupRows === undefined)
      ? "failed"
      : "loading");

  const folderRows = folders.data?.data;
  const fsRows = fileSystems.data?.data;
  const shareRows = shares.data?.data;
  const sharesFailed = shares.isError && shareRows === undefined;
  const nfsRows = nfs.data?.data;
  const nfsFailed = nfs.isError && nfsRows === undefined;

  const items = useMemo((): FolderItem[] | undefined => {
    if (folderRows === undefined) {
      return undefined;
    }
    return folderRows.map((folder) => {
      const fs = fsRows === undefined ? undefined : folderFs(folder, fsRows);
      const reach = reachOf(
        folder.uuid,
        { data: shareRows, failed: sharesFailed },
        { data: nfsRows, failed: nfsFailed },
        on,
      );
      return {
        folder,
        fs,
        state: listState(folder, fs, pending),
        reach,
        who: whoCanOpen(folder, reach, peopleRead),
        storage: {
          key:
            fs?.devicefile ??
            (folder.mntentref === "" ? folder.device : folder.mntentref),
          name: storageWords(fs, folder.device),
        },
      };
    });
  }, [
    folderRows,
    fsRows,
    shareRows,
    sharesFailed,
    nfsRows,
    nfsFailed,
    on,
    pending,
    peopleRead,
  ]);

  /** Every read again, at once; the rows stay on screen meanwhile. */
  const refresh = async () => {
    if (refreshing) {
      return;
    }
    setRefreshing(true);
    try {
      await Promise.allSettled([
        folders.refetch(),
        shares.refetch(),
        nfs.refetch(),
        settings.refetch(),
        services.refetch(),
        fileSystems.refetch(),
        users.refetch(),
        groups.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  return {
    folders,
    shares,
    nfs,
    fileSystems,
    system,
    pending,
    smb,
    items,
    refresh,
    refreshing,
  };
}

export type SharedFoldersList = ReturnType<typeof useSharedFoldersList>;
