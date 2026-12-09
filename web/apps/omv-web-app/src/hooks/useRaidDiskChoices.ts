// SPDX-License-Identifier: GPL-3.0-or-later
// What the RAID create and add flows offer (phase 5 RAID design 0.7, 3.1, 4.2): the plugin's candidates
// (MdMgmt.getCandidates, read when the form opens and on "Try again" or "Look for new disks") and the
// disk-use inputs, placed by raidChoices (the stricter wins). Fail closed: any failed input offers
// nothing. A 404 means the plugin is not installed. A form that opens on a run of this session does
// not look (`look: false`) until it is used again: "Try again" and "Look for new disks" still read.
import { getMdMgmtGetCandidatesQueryOptions } from "@atrium-ui/react-api-omv/generated";
import { useTasks } from "@atrium-ui/react-api-omv/tasks";
import { isRpcError } from "@atrium-ui/react-api-omv/transport";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { diskSession } from "../disks/diskSession.ts";
import type { SessionMarks } from "../disks/diskUse.ts";
import { isRaidPluginMissing } from "../disks/diskWords.ts";
import { raidChoices } from "../raid/raidChoices.ts";
import { useMemoryStore } from "../shell/memoryStore.ts";
import {
  ON_OPEN,
  useConfiguredFs,
  useDetectedFs,
  useDiskList,
  useRaidArrays,
} from "./useDiskReads.ts";
import { useFsApi } from "./useFsApi.ts";
import { useZfsPoolDisks } from "./useZfsReads.ts";

export function useRaidDiskChoices(
  minSize: number | null = null,
  { look = true }: { look?: boolean } = {},
) {
  const api = useFsApi();
  const candidates = useQuery({
    ...getMdMgmtGetCandidatesQueryOptions(),
    ...ON_OPEN,
    retry: false,
    enabled: look,
  });
  const disks = useDiskList();
  const configured = useConfiguredFs();
  const detected = useDetectedFs();
  const arrays = useRaidArrays();
  const zfs = useZfsPoolDisks();
  const session = useMemoryStore(diskSession);
  const tasks = useTasks();
  const [rescanning, setRescanning] = useState(false);

  const missing =
    (candidates.isError &&
      isRpcError(candidates.error) &&
      isRaidPluginMissing(candidates.error)) ||
    (arrays.isError &&
      isRpcError(arrays.error) &&
      isRaidPluginMissing(arrays.error));
  const queries = [candidates, disks, configured, detected, arrays];
  const failedQuery = queries.find((q) => q.isError);
  const failedRead =
    failedQuery ?? (zfs.failed ? { error: zfs.error } : undefined);
  const running = new Set(
    tasks.filter((x) => x.state === "running").map((x) => x.id),
  );
  const marks = (disk: { devicefile: string }): SessionMarks => {
    const wipe = session.wipes[disk.devicefile];
    return {
      wiping: wipe !== undefined && running.has(wipe.taskId),
      wipedAt: session.wipedAt[disk.devicefile],
    };
  };
  const choices = raidChoices(
    {
      candidates: candidates.data,
      disks: disks.data?.data,
      configured: configured.data?.data,
      detected: detected.data,
      arrays: arrays.data,
      zfs: zfs.value,
    },
    marks,
    { failed: failedRead !== undefined, error: failedRead?.error },
    minSize,
  );

  const retry = () => {
    for (const q of queries) {
      if (q.isError || q === candidates) {
        void q.refetch();
      }
    }
    if (zfs.failed) {
      void zfs.refetch();
    }
  };

  /** "Look for new disks": DiskMgmt.rescan, then the reads again. */
  const rescan = async () => {
    if (rescanning) {
      return;
    }
    setRescanning(true);
    try {
      await api.rescan();
    } catch {
      // A failed rescan still reads again: the reads say what is there.
    }
    await Promise.allSettled([
      ...queries.map((q) => q.refetch()),
      zfs.refetch(),
    ]);
    setRescanning(false);
  };

  return { choices, missing, retry, rescan, rescanning };
}
