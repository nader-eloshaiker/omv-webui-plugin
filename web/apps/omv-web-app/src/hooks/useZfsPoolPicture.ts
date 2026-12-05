// SPDX-License-Identifier: GPL-3.0-or-later
// A pool drawn as its disks (docs/design/redesign-zfs.md 1.1) from what a page has read: ZFS's report,
// and on a pool's page each disk's path from getPoolDevices. Each disk is named by its device on this
// NAS when it is among the NAS's disks, else by the name ZFS prints; its kind is the one kept in OMV's
// per-user store (never read from a disk), else a plain disk.
import type { DiskDevice } from "@omv-webui/react-api-omv/generated";
import { diskOf } from "../raid/raidChoices.ts";
import { deviceOf } from "../zfs/zfsChoices.ts";
import type { PoolDisks, PoolReport, PoolState } from "../zfs/zfsModel.ts";
import {
  poolPictureOf,
  reportLabel,
  reportPath,
  type PoolPictureData,
} from "../zfs/zfsPages.ts";
import { useRaidDriveKinds } from "./useRaidDriveKinds.ts";
import { useZfsPageWords } from "./useZfsPageWords.tsx";

/** "/dev/sdb" as these pages draw it: "sdb". */
export const shortDevice = (device: string): string =>
  device.replace(/^\/dev\//, "");

/** `enabled` false reads nothing for the drives' kinds. */
export function useZfsPoolPicture(
  omvDisks: readonly DiskDevice[] | undefined,
  enabled = true,
) {
  const shapeOf = useRaidDriveKinds(omvDisks, enabled);
  const words = useZfsPageWords();
  return (
    view: { report: PoolReport; state: PoolState },
    poolDisks?: PoolDisks,
  ): PoolPictureData | null => {
    const matched = (name: string) =>
      poolDisks?.known === true
        ? poolDisks.disks.find((d) => d.disk.name === name)
        : undefined;
    const scan = view.state.scan;
    return poolPictureOf(view.report, {
      nameOf: (disk) => {
        const known = matched(disk.name);
        if (known !== undefined) {
          return shortDevice(deviceOf(known, omvDisks));
        }
        const found = diskOf(reportPath(disk.name), omvDisks);
        return found === undefined
          ? reportLabel(disk.name)
          : shortDevice(found.canonicaldevicefile);
      },
      shapeOf: (disk) =>
        shapeOf(matched(disk.name)?.path ?? reportPath(disk.name)),
      rebuilt:
        scan !== null && scan.kind === "rebuild" && scan.status === "running"
          ? scan.percent
          : null,
      was: words.was,
      classLabel: words.classLabel,
    });
  };
}
